package de.babyguide.app;

import android.os.Bundle;
import android.os.Environment;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Capacitor legt Kamerafotos hier ab und löscht sie nicht. Nach der Auswertung braucht sie niemand mehr.
        File folder = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        File[] photos = folder == null ? null : folder.listFiles();
        if (photos != null) for (File photo : photos) photo.delete();
        // Offene Bottom-Sheets legen einen Verlaufseintrag an: Zurück schließt erst das Sheet, dann die App.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = getBridge().getWebView();
                if (webView.canGoBack()) webView.goBack();
                else finish();
            }
        });
    }
}
