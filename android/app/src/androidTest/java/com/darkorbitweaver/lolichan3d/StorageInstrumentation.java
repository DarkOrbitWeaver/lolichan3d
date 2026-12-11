package com.darkorbitweaver.lolichan3d;
import android.app.Instrumentation;
import android.os.Bundle;
import android.util.Base64;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.UUID;

/** Exercises the actual native store in an isolated cache directory, never user artwork. */
public final class StorageInstrumentation extends Instrumentation {
    private Bundle args;
    @Override public void onCreate(Bundle args){super.onCreate(args);this.args=args;start();}
    @Override public void onStart(){
        if(args!=null&&args.containsKey("phase")){crashPhase();return;}
        Bundle result=new Bundle();File root=new File(getTargetContext().getCacheDir(),"storage-test-"+UUID.randomUUID());
        ProjectStore store=new ProjectStore(null,root);
        try{
            String id=UUID.randomUUID().toString();
            put(store,id,"first");put(store,id,"second");
            assertRead(store,id,"second",false);
            store.reset();assertRead(store,id,"second",false);
            begin(store,id,"third");store.reset();assertRead(store,id,"second",false);
            // Reject incomplete/invalid chunks and preserve preceding checkpoint.
            begin(store,id,"third");
            boolean rejected=false;try{store.finish();}catch(Exception e){rejected=true;}finally{store.reset();}
            if(!rejected)throw new AssertionError("Incomplete transfer accepted");
            assertRead(store,id,"second",false);
            File[] files=new File(root,id).listFiles((d,n)->n.endsWith(".rev"));
            if(files==null||files.length!=2)throw new AssertionError("Unexpected checkpoint count");
            Arrays.sort(files);try(FileOutputStream bad=new FileOutputStream(files[1],true)){bad.write(9);bad.getFD().sync();}
            assertRead(store,id,"first",true);
            put(store,id,"recovered");assertRead(store,id,"recovered",false);
            put(store,id,"recovered");File[] after=new File(root,id).listFiles((d,n)->n.endsWith(".rev"));
            if(after==null||after.length!=3)throw new AssertionError("Duplicate revision or retention error");
            // Persist a draft separately and make completed commits discard it.
            byte[] draft="live".getBytes(StandardCharsets.UTF_8);
            StringBuilder draftHash=new StringBuilder();for(byte b:MessageDigest.getInstance("SHA-256").digest(draft))draftHash.append(String.format(java.util.Locale.ROOT,"%02x",b&255));
            store.start(new JSONObject().put("id",id).put("size",draft.length).put("sha256",draftHash.toString()).put("kind","draft"));
            store.chunk(new JSONObject().put("data",Base64.encodeToString(draft,Base64.NO_WRAP)));store.finish();
            JSONObject dm=new JSONObject();store.readDraft(id,dm);JSONObject dd=new JSONObject();store.next(dd);
            if(!"live".equals(new String(Base64.decode(dd.getString("data"),Base64.NO_WRAP),StandardCharsets.UTF_8)))throw new AssertionError("Draft missing");
            store.reset();put(store,id,"recovered");dm=new JSONObject();store.readDraft(id,dm);if(!dm.optBoolean("empty"))throw new AssertionError("Committed draft resurrected");
            // Invalid ID may not traverse the private project directory.
            rejected=false;try{begin(store,"../escape","invalid");}catch(Exception e){rejected=true;}finally{store.reset();}
            if(!rejected)throw new AssertionError("Path traversal accepted");
            assertRead(store,id,"recovered",false);
            result.putString("stream","\nPASS: native snapshot, interrupted transfer, corruption recovery, duplicate revision, draft lifecycle, traversal rejection.\n");
            finish(android.app.Activity.RESULT_OK,result);
        }catch(Throwable failure){result.putString("stream","\nFAIL: "+failure+"\n");finish(android.app.Activity.RESULT_CANCELED,result);}
        finally{store.reset();store.close();remove(root);}
    }
    private void crashPhase(){
        Bundle result=new Bundle();String token=args.getString("token",""),phase=args.getString("phase","");
        if(!token.matches("[0-9a-f-]{36}")){result.putString("stream","FAIL: invalid test token");finish(android.app.Activity.RESULT_CANCELED,result);return;}
        File root=new File(getTargetContext().getCacheDir(),"storage-process-"+token);
        ProjectStore store=new ProjectStore(null,root);
        try{
            if("seed".equals(phase)){
                put(store,token,"acknowledged artwork");
                begin(store,token,"interrupted replacement");
                store.chunk(new JSONObject().put("data",Base64.encodeToString("partial".getBytes(StandardCharsets.UTF_8),Base64.NO_WRAP)));
                // Deliberately leave the staged transfer open. The test driver force-stops the process.
                result.putString("stream","\nPASS: process interruption fixture seeded.\n");
            }else if("verify".equals(phase)){
                assertRead(store,token,"acknowledged artwork",false);
                store.reset();store.close();remove(root);
                result.putString("stream","\nPASS: acknowledged artwork survived process termination; partial write ignored.\n");
            }else throw new AssertionError("Invalid phase");
            finish(android.app.Activity.RESULT_OK,result);
        }catch(Throwable failure){store.reset();store.close();remove(root);result.putString("stream","\nFAIL: "+failure+"\n");finish(android.app.Activity.RESULT_CANCELED,result);}
    }
    private static void begin(ProjectStore s,String id,String value)throws Exception{
        byte[] bytes=value.getBytes(StandardCharsets.UTF_8);StringBuilder hash=new StringBuilder();for(byte b:MessageDigest.getInstance("SHA-256").digest(bytes))hash.append(String.format(java.util.Locale.ROOT,"%02x",b&255));
        s.start(new JSONObject().put("id",id).put("size",bytes.length).put("sha256",hash.toString()));
    }
    private static void put(ProjectStore s,String id,String value)throws Exception{begin(s,id,value);s.chunk(new JSONObject().put("data",Base64.encodeToString(value.getBytes(StandardCharsets.UTF_8),Base64.NO_WRAP)));s.finish();}
    private static void assertRead(ProjectStore s,String id,String expected,boolean recovered)throws Exception{JSONObject meta=new JSONObject();s.read(id,meta);JSONObject data=new JSONObject();s.next(data);String actual=new String(Base64.decode(data.getString("data"),Base64.NO_WRAP),StandardCharsets.UTF_8);s.reset();if(!expected.equals(actual)||meta.optBoolean("recovered")!=recovered)throw new AssertionError("Unexpected recovery state");}
    private static void remove(File f){File[] children=f.listFiles();if(children!=null)for(File c:children)remove(c);f.delete();}
}
