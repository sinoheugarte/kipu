package pe.kipu.app;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Abre una app instalada por su paquete (por ejemplo Outlook) en su pantalla de inicio. */
@CapacitorPlugin(name = "AbrirApp")
public class AbrirAppPlugin extends Plugin {
    @PluginMethod
    public void abrir(PluginCall call) {
        final String paquete = call.getString("paquete", "");
        final JSObject r = new JSObject();
        try {
            Intent i = getContext().getPackageManager().getLaunchIntentForPackage(paquete);
            if (i == null) { r.put("abierta", false); call.resolve(r); return; }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            r.put("abierta", true);
        } catch (Exception e) {
            r.put("abierta", false);
        }
        call.resolve(r);
    }
}
