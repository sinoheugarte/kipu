package pe.kipu.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PantallaPlugin.class);   // pantalla encendida durante la presentación
        registerPlugin(AbrirAppPlugin.class);   // abre Outlook instalado tras crear el borrador
        registerPlugin(SubirPlugin.class);   // subidas a Outlook y OneDrive con la red de Android
        registerPlugin(CompartirPlugin.class);   // compartir varios archivos (WhatsApp directo al contacto)
        super.onCreate(savedInstanceState);
    }
}
