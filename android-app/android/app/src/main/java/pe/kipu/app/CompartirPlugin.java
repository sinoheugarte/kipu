package pe.kipu.app;

import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.ArrayList;

/**
 * Comparte varios archivos de verdad (el plugin Share los pasaba en un formato que WhatsApp no lee y sin permiso de lectura).
 * Con "app" abre esa app directo (WhatsApp, Outlook); con "numero" abre el chat de ese contacto en WhatsApp.
 * Se resuelve cuando el usuario vuelve a Kipu.
 */
@CapacitorPlugin(name = "Compartir")
public class CompartirPlugin extends Plugin {
    private boolean instalada(String p) {
        try { getContext().getPackageManager().getPackageInfo(p, 0); return true; } catch (PackageManager.NameNotFoundException e) { return false; }
    }

    @PluginMethod
    public void compartir(PluginCall call) {
        try {
            JSArray rutas = call.getArray("archivos", new JSArray());
            String texto = call.getString("texto", null), asunto = call.getString("asunto", null);
            String app = call.getString("app", null), numero = call.getString("numero", null);
            ArrayList<Uri> uris = new ArrayList<>();
            String tipo = null;
            for (int i = 0; i < rutas.length(); i++) {
                String r = rutas.getString(i);
                File f = new File(Uri.parse(r).getPath());
                uris.add(FileProvider.getUriForFile(getActivity(), getContext().getPackageName() + ".fileprovider", f));
                String t = getContext().getContentResolver().getType(uris.get(i));
                if (t == null) t = "application/octet-stream";
                // tipo común: igual → ese; mismo grupo (application/pdf + application/vnd…) → "application/*"; si no, "*/*"
                if (tipo == null) tipo = t;
                else if (!tipo.equals(t)) { String g = t.split("/")[0]; tipo = tipo.startsWith(g + "/") ? g + "/*" : "*/*"; }
            }
            Intent it = new Intent(uris.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND);
            it.setType(tipo == null ? "text/plain" : tipo);
            if (uris.size() > 1) it.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            else if (uris.size() == 1) it.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            if (!uris.isEmpty()) {
                ClipData cd = ClipData.newRawUri("", uris.get(0));
                for (int i = 1; i < uris.size(); i++) cd.addItem(new ClipData.Item(uris.get(i)));
                it.setClipData(cd);
                it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
            // WhatsApp descarta los documentos si llegan junto con un texto: con archivos, el texto va al portapapeles para pegarlo
            if (texto != null && (uris.isEmpty() || !call.getBoolean("textoAparte", false))) it.putExtra(Intent.EXTRA_TEXT, texto);
            if (texto != null && call.getBoolean("textoAparte", false)) {
                android.content.ClipboardManager cm = (android.content.ClipboardManager) getContext().getSystemService(android.content.Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(android.content.ClipData.newPlainText("Kipu", texto));
            }
            android.util.Log.i("KipuCompartir", "archivos=" + uris + " tipo=" + it.getType() + " app=" + app);
            if (asunto != null) it.putExtra(Intent.EXTRA_SUBJECT, asunto);
            Intent abrir = it;
            if (app != null) {
                String paq = null;
                if (app.equals("whatsapp")) paq = instalada("com.whatsapp") ? "com.whatsapp" : (instalada("com.whatsapp.w4b") ? "com.whatsapp.w4b" : null);
                else if (instalada(app)) paq = app;
                if (paq != null) {
                    it.setPackage(paq);
                    // sin "jid": abriendo el chat directo WhatsApp descarta los archivos y solo deja el texto; con la lista de contactos sí los adjunta
                } else abrir = Intent.createChooser(it, call.getString("titulo", "Compartir"));
            } else abrir = Intent.createChooser(it, call.getString("titulo", "Compartir"));
            startActivityForResult(call, abrir, "volvio");
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    @ActivityCallback
    private void volvio(PluginCall call, ActivityResult r) {
        if (call == null) return;
        JSObject o = new JSObject();
        o.put("ok", true);
        call.resolve(o);
    }
}
