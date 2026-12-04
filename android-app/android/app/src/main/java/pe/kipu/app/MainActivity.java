package pe.kipu.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PantallaPlugin.class);   // pantalla encendida durante la presentación
        registerPlugin(AbrirAppPlugin.class);   // abre Outlook instalado tras crear el borrador
        super.onCreate(savedInstanceState);
    }
}
