package com.darkorbitweaver.lolichan3d;

import android.util.AtomicFile;
import android.util.Base64;
import androidx.webkit.JavaScriptReplyProxy;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** App-private, checksummed snapshot store, independent of the WebView renderer. */
final class ProjectStore {
    private static final long LIMIT = 40L * 1024 * 1024;
    private static final int CHUNK = 65536, KEEP = 3;
    private final MainActivity host;
    private final File root;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private File staging, directory;
    private OutputStream output;
    private InputStream input;
    private MessageDigest digest;
    private String projectId, expectedHash;
    private long expected, received;
    private boolean draft,activate;

    ProjectStore(MainActivity host) {
        this(host,new File(host.getFilesDir(), "projects-v1"));
    }
    ProjectStore(MainActivity host,File root){this.host=host;this.root=root;
    }

    void receive(String data, JavaScriptReplyProxy reply) {
        worker.execute(() -> {
            JSONObject response = new JSONObject();
            String request = "";
            try {
                if (data == null || data.length() > 100000) throw new IOException("Invalid storage message.");
                JSONObject msg = new JSONObject(data);
                request = msg.optString("request");
                response.put("status", "ok");
                switch (msg.getString("action")) {
                    case "start": start(msg); break;
                    case "chunk": chunk(msg); break;
                    case "finish": finish(); break;
                    case "read": read(msg.optString("id"), response,msg.optLong("number",0)); break;
                    case "versions": versions(msg.getString("id"),response);break;
                    case "readDraft": readDraft(msg.getString("id"),response);break;
                    case "clearDraft": clearDraft(msg.getString("id"));break;
                    case "next": next(response); break;
                    case "list": list(response); break;
                    case "cancel": reset(); break;
                    default: throw new IOException("Unknown storage request.");
                }
            } catch (Exception e) {
                reset();
                try { response = new JSONObject().put("status","error").put("message","Artwork storage failed. Previous saved revisions are retained."); }
                catch (Exception ignored) {}
                android.util.Log.w("LolichanStorage", "Storage operation failed", e);
            }
            try { response.put("request",request); } catch (Exception ignored) {}
            final String payload = response.toString();
            host.runOnUiThread(() -> { try { reply.postMessage(payload); } catch (RuntimeException ignored) {} });
        });
    }

    private File folder(String id) throws IOException {
        if (!id.matches("[0-9a-fA-F-]{36}")) throw new IOException("Invalid project ID");
        return new File(root,id);
    }
    private void ensure(File dir) throws IOException {
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Cannot create storage directory");
    }
    void start(JSONObject msg) throws Exception {
        reset();
        projectId = msg.getString("id");
        directory = folder(projectId); ensure(directory);
        expected = msg.getLong("size"); expectedHash = msg.getString("sha256");
        if (expected < 1 || expected > LIMIT || !expectedHash.matches("[a-f0-9]{64}")) throw new IOException("Invalid snapshot");
        draft="draft".equals(msg.optString("kind"));activate=msg.optBoolean("activate",true);
        if(draft&&expected>2L*1024*1024)throw new IOException("Draft exceeds limit");
        staging = new File(directory,draft?"draft-pending.tmp":"pending.tmp");
        output = new BufferedOutputStream(new FileOutputStream(staging));
        digest = MessageDigest.getInstance("SHA-256"); received = 0;
    }
    void chunk(JSONObject msg) throws Exception {
        if (output == null) throw new IOException("No open snapshot");
        byte[] bytes = Base64.decode(msg.getString("data"),Base64.NO_WRAP);
        if (bytes.length == 0 || bytes.length > CHUNK || received + bytes.length > expected) throw new IOException("Invalid chunk");
        output.write(bytes); digest.update(bytes); received += bytes.length;
    }
    private static String hex(byte[] bytes) {
        StringBuilder text = new StringBuilder(bytes.length*2);
        for (byte b : bytes) text.append(String.format(Locale.ROOT,"%02x",b & 255));
        return text.toString();
    }
    private File[] revisions(File dir) {
        File[] files=dir.listFiles((d,n)->n.matches("[0-9]{19}\\.rev"));
        if(files==null)return new File[0];
        Arrays.sort(files,Comparator.comparing(File::getName).reversed());return files;
    }
    void finish() throws Exception {
        if (output==null || received!=expected) throw new IOException("Incomplete snapshot");
        output.close();output=null;
        if(!expectedHash.equals(hex(digest.digest())))throw new IOException("Snapshot checksum mismatch");
        if(draft){try{publish(new AtomicFile(new File(directory,"draft.rev")));}finally{reset();}return;}
        File[] previous=revisions(directory);
        if(previous.length>0){
            String latest=null;try{latest=verify(previous[0]);}catch(Exception ignored){}
            if(expectedHash.equals(latest)){try{if(activate)publishActive();clearDraft(projectId);}finally{reset();}return;}
        }
        long number=previous.length==0?1:Math.addExact(Long.parseLong(previous[0].getName().substring(0,19)),1);
        // Keep the old checkpoint untouched until the new file is fully synced.
        AtomicFile target=new AtomicFile(new File(directory,String.format(Locale.ROOT,"%019d.rev",number)));
        FileOutputStream dest=null;
        try {
            dest=target.startWrite();
            dest.write((expectedHash+"\n").getBytes(StandardCharsets.US_ASCII));
            try(InputStream source=new BufferedInputStream(new FileInputStream(staging))){
                byte[] buffer=new byte[CHUNK];int n;while((n=source.read(buffer))!=-1)dest.write(buffer,0,n);
            }
            dest.getFD().sync();target.finishWrite(dest);dest=null;
            // AtomicFile.finishWrite is void: verify the published file before acknowledging.
            File published=target.getBaseFile();
            if(!expectedHash.equals(verify(published)))throw new IOException("Checkpoint publication failed");
            if(activate)publishActive();clearDraft(projectId);
            File[] files=revisions(directory);
            // Preserve the newest valid checkpoint and two preceding entries.
            for(int i=KEEP;i<files.length;i++)files[i].delete();
        } finally { if(dest!=null)target.failWrite(dest); reset(); }
    }
    private void publish(AtomicFile target)throws Exception{
        FileOutputStream dest=null;
        try{
            dest=target.startWrite();dest.write((expectedHash+"\n").getBytes(StandardCharsets.US_ASCII));
            try(InputStream source=new BufferedInputStream(new FileInputStream(staging))){byte[] buffer=new byte[CHUNK];int n;while((n=source.read(buffer))!=-1)dest.write(buffer,0,n);}
            dest.getFD().sync();target.finishWrite(dest);dest=null;
            if(!expectedHash.equals(verify(target.getBaseFile())))throw new IOException("Publication failed");
        }finally{if(dest!=null)target.failWrite(dest);}
    }
    void clearDraft(String id)throws IOException{
        File f=new File(folder(id),"draft.rev");
        new AtomicFile(f).delete();
        if(f.exists()||new File(f.getPath()+".bak").exists()||new File(f.getPath()+".new").exists())throw new IOException("Draft cleanup failed");
    }
    void readDraft(String id,JSONObject response)throws Exception{
        reset();File f=new File(folder(id),"draft.rev");
        if(!f.exists()){response.put("empty",true);return;}
        String hash=verify(f);input=new BufferedInputStream(new FileInputStream(f));header(input);
        response.put("id",id).put("size",f.length()-65).put("sha256",hash);
    }
    private void publishActive() throws IOException {
        AtomicFile active=new AtomicFile(new File(root,"active"));
        FileOutputStream pointer=null;
        try{pointer=active.startWrite();pointer.write(projectId.getBytes(StandardCharsets.US_ASCII));pointer.getFD().sync();active.finishWrite(pointer);pointer=null;}
        finally{if(pointer!=null)active.failWrite(pointer);}
        if(!projectId.equals(activeId()))throw new IOException("Active project publication failed");
    }
    private String activeId() throws IOException {
        AtomicFile active=new AtomicFile(new File(root,"active"));
        if(!active.getBaseFile().exists()&&!new File(root,"active.bak").exists())return "";
        String id=new String(active.readFully(),StandardCharsets.US_ASCII);folder(id);return id;
    }
    private String header(InputStream stream) throws IOException {
        byte[] bytes=new byte[65];int offset=0;
        while(offset<bytes.length){int n=stream.read(bytes,offset,bytes.length-offset);if(n<0)throw new IOException("Truncated header");offset+=n;}
        String value=new String(bytes,StandardCharsets.US_ASCII);
        if(!value.matches("[a-f0-9]{64}\\n"))throw new IOException("Invalid header");
        return value.substring(0,64);
    }
    private String verify(File file) throws Exception {
        if(file.length()<66 || file.length()>LIMIT+65)throw new IOException("Invalid checkpoint length");
        try(InputStream stream=new BufferedInputStream(new FileInputStream(file))){
            String hash=header(stream);MessageDigest md=MessageDigest.getInstance("SHA-256");
            byte[] buffer=new byte[CHUNK];int n;while((n=stream.read(buffer))!=-1)md.update(buffer,0,n);
            if(!hash.equals(hex(md.digest())))throw new IOException("Checkpoint checksum mismatch");return hash;
        }
    }
    void read(String id,JSONObject response)throws Exception{read(id,response,0);}
    private void read(String id,JSONObject response,long number) throws Exception {
        reset();
        if(id.isEmpty())id=activeId();
        if(id.isEmpty()){
            // A crash before publishing the first active pointer may leave a valid file.
            File[] dirs=root.listFiles(File::isDirectory);
            if(dirs!=null){Arrays.sort(dirs,Comparator.comparingLong(File::lastModified).reversed());for(File dir:dirs)if(revisions(dir).length>0){id=dir.getName();break;}}
        }
        if(id.isEmpty()){response.put("empty",true);return;}
        File dir=folder(id);File[] files=revisions(dir);
        if(files.length==0){if(id.equals(activeId()))throw new IOException("Active project missing");response.put("empty",true);return;}
        for(int i=0;i<files.length;i++){
            if(number>0&&Long.parseLong(files[i].getName().substring(0,19))!=number)continue;
            String hash;try{hash=verify(files[i]);}catch(Exception invalid){continue;}
            input=new BufferedInputStream(new FileInputStream(files[i]));header(input);
            response.put("id",id).put("size",files[i].length()-65).put("sha256",hash).put("recovered",i>0);return;
        }
        throw new IOException("No verified checkpoint");
    }
    void next(JSONObject response) throws Exception {
        if(input==null)throw new IOException("No open checkpoint");
        byte[] buffer=new byte[CHUNK];int total=0;
        while(total<buffer.length){int n=input.read(buffer,total,buffer.length-total);if(n<0)break;total+=n;}
        if(total==0)throw new IOException("Unexpected end of checkpoint");
        response.put("data",Base64.encodeToString(buffer,0,total,Base64.NO_WRAP));
    }
    private void versions(String id,JSONObject response)throws Exception{
        JSONArray records=new JSONArray();
        for(File f:revisions(folder(id))){
            boolean valid=true;try{verify(f);}catch(Exception e){valid=false;}
            records.put(new JSONObject().put("number",Long.parseLong(f.getName().substring(0,19))).put("created",f.lastModified()).put("valid",valid));
        }
        response.put("versions",records);
    }
    private void list(JSONObject response) throws Exception {
        JSONArray ids=new JSONArray();File[] dirs=root.listFiles(File::isDirectory);
        if(dirs!=null)for(File dir:dirs)if(dir.getName().matches("[0-9a-fA-F-]{36}")&&revisions(dir).length>0)ids.put(dir.getName());
        response.put("ids",ids);
    }
    void reset(){
        try{if(output!=null)output.close();}catch(IOException ignored){}
        try{if(input!=null)input.close();}catch(IOException ignored){}
        if(staging!=null)staging.delete();staging=null;output=null;input=null;digest=null;directory=null;
    }
    void cancel(){worker.execute(this::reset);}
    void close(){worker.execute(this::reset);worker.shutdown();}
}
