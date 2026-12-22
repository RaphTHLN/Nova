package com.nova.launcher;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.KeyEvent;

public class MainActivity extends Activity {
    private NovaWeb web;
    private boolean longPress;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new NovaWeb(this, "", this::recreate);
        setContentView(web);
        web.requestFocus();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    /** La WebView ne signale pas les appuis longs sur OK : on les envoie à la page sous le nom ContextMenu. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER) {
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() > 0) {
                if (event.getRepeatCount() == 1) sendKey("ContextMenu");
                longPress = true;
                return true;
            }
            if (event.getAction() == KeyEvent.ACTION_UP && longPress) {
                longPress = false;
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    /** Bouton Accueil alors que Nova est déjà affiché. */
    @Override
    protected void onNewIntent(Intent intent) {
        sendKey("BrowserHome");
    }

    /** Un écran d'accueil ne se ferme pas : Retour ne sert que dans les paramètres. */
    @Override
    public void onBackPressed() {
        sendKey("Escape");
    }

    private void sendKey(String key) {
        web.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{key:'" + key + "'}))", null);
    }
}
