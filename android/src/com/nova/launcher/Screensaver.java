package com.nova.launcher;

import android.Manifest;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.provider.Settings;

/** Choix de l'écran de veille du système. Demande WRITE_SECURE_SETTINGS, à accorder avec adb. */
class Screensaver {
    private static final String COMPONENT = "screensaver_components";
    private static final String ENABLED = "screensaver_enabled";

    /** Délai en minutes, 0 si Nova n'est pas l'écran de veille, -1 si l'autorisation manque. */
    static int getMinutes(Context context) {
        if (context.checkSelfPermission(Manifest.permission.WRITE_SECURE_SETTINGS) != PackageManager.PERMISSION_GRANTED) return -1;
        ContentResolver resolver = context.getContentResolver();
        if (!isNova(context) || Settings.Secure.getInt(resolver, ENABLED, 0) == 0) return 0;
        return Settings.System.getInt(resolver, Settings.System.SCREEN_OFF_TIMEOUT, 0) / 60000;
    }

    static void setMinutes(Context context, int minutes) {
        if (getMinutes(context) < 0) return;
        ContentResolver resolver = context.getContentResolver();
        SharedPreferences previous = context.getSharedPreferences("screensaver", Context.MODE_PRIVATE);
        if (minutes > 0) {
            if (!isNova(context)) {
                previous.edit()
                        .putString(COMPONENT, Settings.Secure.getString(resolver, COMPONENT))
                        .putInt(ENABLED, Settings.Secure.getInt(resolver, ENABLED, 1))
                        .putInt("timeout", Settings.System.getInt(resolver, Settings.System.SCREEN_OFF_TIMEOUT, 600000))
                        .apply();
            }
            Settings.Secure.putString(resolver, COMPONENT, new ComponentName(context, NovaDream.class).flattenToString());
            Settings.Secure.putInt(resolver, ENABLED, 1);
            Settings.System.putInt(resolver, Settings.System.SCREEN_OFF_TIMEOUT, minutes * 60000);
        } else if (isNova(context)) {
            // Rend à la télé son écran de veille d'avant.
            Settings.Secure.putString(resolver, COMPONENT, previous.getString(COMPONENT, null));
            Settings.Secure.putInt(resolver, ENABLED, previous.getInt(ENABLED, 1));
            Settings.System.putInt(resolver, Settings.System.SCREEN_OFF_TIMEOUT, previous.getInt("timeout", 600000));
        }
    }

    private static boolean isNova(Context context) {
        String current = Settings.Secure.getString(context.getContentResolver(), COMPONENT);
        return current != null && new ComponentName(context, NovaDream.class).equals(ComponentName.unflattenFromString(current));
    }
}
