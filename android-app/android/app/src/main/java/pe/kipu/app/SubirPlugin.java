package pe.kipu.app;

import android.util.Base64;
import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Iterator;

/**
 * Hace pedidos HTTP (Outlook, OneDrive) con la red de Android, fuera del WebView:
 * en el WebView las subidas grandes se quedaban detenidas. Informa el avance de la subida.
 */
@CapacitorPlugin(name = "Subir")
public class SubirPlugin extends Plugin {
    @PluginMethod
    public void pedir(PluginCall call) {
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                final String id = call.getString("id", "");
                final String metodo = call.getString("metodo", "GET");
                final String datos = call.getString("datos", null);
                final byte[] cuerpo = datos == null ? null : Base64.decode(datos, Base64.DEFAULT);
                c = (HttpURLConnection) new URL(call.getString("url")).openConnection();
                c.setRequestMethod(metodo);
                c.setUseCaches(false);
                c.setRequestProperty("Connection", "close");   // sin conexiones reusadas: una vieja puede quedarse colgada esperando la respuesta
                c.setConnectTimeout(30000);
                c.setReadTimeout(call.getInt("limite", 120000));
                JSObject h = call.getObject("cabeceras", new JSObject());
                Iterator<String> k = h.keys();
                while (k.hasNext()) { String n = k.next(); c.setRequestProperty(n, h.getString(n)); }
                if (cuerpo != null) {
                    c.setDoOutput(true);
                    c.setFixedLengthStreamingMode(cuerpo.length);
                    OutputStream o = c.getOutputStream();
                    final int T = 65536;
                    long ultimo = 0;
                    for (int p = 0; p < cuerpo.length; p += T) {
                        o.write(cuerpo, p, Math.min(T, cuerpo.length - p));
                        long ahora = System.currentTimeMillis();
                        if (ahora - ultimo > 200 || p + T >= cuerpo.length) {
                            ultimo = ahora;
                            JSObject a = new JSObject();
                            a.put("id", id);
                            a.put("f", Math.min(1.0, (double) (p + T) / cuerpo.length));
                            notifyListeners("avance", a);
                        }
                    }
                    o.flush();
                    o.close();
                }
                Log.i("KipuSubir", metodo + " enviado, esperando respuesta: " + c.getURL().getHost());
                final int st = c.getResponseCode();
                Log.i("KipuSubir", "respuesta " + st);
                InputStream in = st >= 400 ? c.getErrorStream() : c.getInputStream();
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                if (in != null) { byte[] buf = new byte[16384]; int n; while ((n = in.read(buf)) > 0) b.write(buf, 0, n); in.close(); }
                JSObject r = new JSObject();
                r.put("status", st);
                r.put("texto", b.toString("UTF-8"));
                call.resolve(r);
            } catch (java.net.SocketTimeoutException e) {
                call.reject("tiempo", "TIEMPO");
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()), "RED");
            } finally {
                if (c != null) c.disconnect();
            }
        }).start();
    }
}
