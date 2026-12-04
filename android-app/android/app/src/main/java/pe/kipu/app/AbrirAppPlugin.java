package pe.kipu.app;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Abre una app instalada (por ejemplo Outlook) probando varias formas, y dice cuál funcionó. */
@CapacitorPlugin(name = "AbrirApp")
public class AbrirAppPlugin extends Plugin {
    private boolean lanzar(Intent i) {
        try {
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(i);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    @PluginMethod
    public void abrir(PluginCall call) {
        final String paquete = call.getString("paquete", "");
        final String enlace = call.getString("enlace", "");
        getActivity().runOnUiThread(() -> {
            final JSObject r = new JSObject();
            String via = "";
            Intent i = null;
            try { i = getContext().getPackageManager().getLaunchIntentForPackage(paquete); } catch (Exception e) { }
            if (i != null && lanzar(i)) via = "paquete";
            if (via.isEmpty()) {
                Intent m = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setPackage(paquete);
                if (lanzar(m)) via = "inicio";
            }
            if (via.isEmpty() && !enlace.isEmpty()) {
                Intent v = new Intent(Intent.ACTION_VIEW, Uri.parse(enlace)).setPackage(paquete);
                if (lanzar(v)) via = "enlace";
            }
            r.put("abierta", !via.isEmpty());
            r.put("via", via);
            call.resolve(r);
        });
    }
}
