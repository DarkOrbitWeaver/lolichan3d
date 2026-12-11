package com.darkorbitweaver.lolichan3d;

import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.webkit.JavaScriptReplyProxy;
import org.json.JSONObject;
import java.io.*;
import java.security.MessageDigest;
import java.util.Locale;

/** Bounded, origin-scoped transfer to the Android Storage Access Framework. */
final class ExportBridge {
    private static final long MAX_BYTES = 40L * 1024 * 1024;
    private static final int MAX_CHUNK = 64 * 1024;
    private final MainActivity host;
    private File temp;
    private OutputStream stream;
    private String name, mime;
    private long expected, received;
    private MessageDigest digest;
    private String expectedHash;
    private boolean choosing;
    private JavaScriptReplyProxy pending;

    ExportBridge(MainActivity host) { this.host = host; }

    void receive(String data, JavaScriptReplyProxy reply) {
        try {
            if (data == null || data.length() > 100000) throw new IOException("Invalid export message");
            JSONObject msg = new JSONObject(data);
            switch (msg.getString("action")) {
                case "start":
                    if (temp != null || choosing) throw new IOException("An export is already active");
                    name = msg.getString("name");
                    mime = msg.getString("mime");
                    expected = msg.getLong("size");expectedHash=msg.getString("sha256");
                    if(!expectedHash.matches("[a-f0-9]{64}"))throw new IOException("Invalid export checksum");
                    digest=MessageDigest.getInstance("SHA-256");
                    if (!name.matches("[A-Za-z0-9._ -]{1,120}") || !name.matches(".*\\.(loli3d|glb|png)$") ||
                        !(mime.equals("application/json") || mime.equals("model/gltf-binary") || mime.equals("image/png")) ||
                        expected < 0 || expected > MAX_BYTES) throw new IOException("Unsupported export");
                    temp = File.createTempFile("artwork-", ".tmp", host.getCacheDir());
                    stream = new BufferedOutputStream(new FileOutputStream(temp));
                    received = 0;
                    send(reply, "ok", "");
                    break;
                case "chunk":
                    if (stream == null || choosing) throw new IOException("No open export");
                    byte[] bytes = Base64.decode(msg.getString("data"), Base64.NO_WRAP);
                    if (bytes.length > MAX_CHUNK || received + bytes.length > expected) throw new IOException("Invalid chunk size");
                    stream.write(bytes);digest.update(bytes);
                    received += bytes.length;
                    send(reply, "ok", "");
                    break;
                case "finish":
                    if (stream == null || received != expected || choosing) throw new IOException("Incomplete export");
                    stream.close(); stream = null;
                    StringBuilder actual=new StringBuilder();for(byte b:digest.digest())actual.append(String.format(Locale.ROOT,"%02x",b&255));
                    if(!expectedHash.equals(actual.toString()))throw new IOException("Export checksum mismatch");
                    choosing = true; pending = reply;
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType(mime);
                    intent.putExtra(Intent.EXTRA_TITLE, name);
                    host.startActivityForResult(intent, MainActivity.SAVE_FILE);
                    break;
                case "cancel":
                    cancel();
                    send(reply,"ok","");
                    break;
                default: throw new IOException("Unknown export message");
            }
        } catch (Exception e) {
            cancel();
            send(reply,"error",e.getMessage() == null ? "Export failed" : e.getMessage());
        }
    }

    void complete(Uri uri) {
        if (!choosing || temp == null) return;
        final File source = temp;
        final JavaScriptReplyProxy reply = pending;
        temp = null; pending = null; choosing = false;
        if (uri == null) { source.delete(); send(reply,"error","Export cancelled"); return; }
        new Thread(() -> {
            String error = null;
            try (InputStream input = new FileInputStream(source);
                 OutputStream output = host.getContentResolver().openOutputStream(uri,"w")) {
                if (output == null) throw new IOException("Unable to open destination");
                byte[] buffer = new byte[65536];
                int n;
                while ((n = input.read(buffer)) != -1) output.write(buffer,0,n);
            } catch (Exception e) { error = e.getMessage() == null ? "Save failed" : e.getMessage(); }
            finally { source.delete(); }
            final String result = error;
            host.runOnUiThread(() -> send(reply,result == null ? "ok" : "error",result == null ? "" : result));
        },"artwork-export").start();
    }

    void cancel() {
        try { if (stream != null) stream.close(); } catch (IOException ignored) {}
        stream = null;
        if (temp != null) temp.delete();
        temp = null; pending = null; choosing = false; received = expected = 0;digest=null;expectedHash=null;
    }
    private static void send(JavaScriptReplyProxy reply, String status, String message) {
        if (reply == null) return;
        try {
            JSONObject result = new JSONObject();
            result.put("status", status); result.put("message", message);
            reply.postMessage(result.toString());
        } catch (Exception ignored) { /* renderer may have been destroyed */ }
    }
}
