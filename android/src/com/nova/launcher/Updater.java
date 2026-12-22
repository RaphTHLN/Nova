package com.nova.launcher;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Télécharge une release de Nova et la confie à Android, qui demande confirmation et vérifie la signature. */
public class Updater extends BroadcastReceiver {
    private static final String RELEASES = "https://github.com/RaphTHLN/Nova/releases/download/";
    private static final int FLAG_MUTABLE = 1 << 25; // PendingIntent.FLAG_MUTABLE, absent du SDK 29

    static void install(Context context, String url) {
        if (!url.startsWith(RELEASES)) return;
        Context app = context.getApplicationContext();
        new Thread(() -> {
            try {
                download(app, url);
            } catch (IOException | RuntimeException e) {
                new Handler(Looper.getMainLooper()).post(() -> fail(app, e.getMessage()));
            }
        }).start();
    }

    private static void download(Context context, String url) throws IOException {
        PackageInstaller installer = context.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params =
                new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(context.getPackageName());
        int id = installer.createSession(params);
        try (PackageInstaller.Session session = installer.openSession(id)) {
            HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(15000);
            try (InputStream in = connection.getInputStream(); OutputStream out = session.openWrite("nova", 0, -1)) {
                byte[] buffer = new byte[65536];
                for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
                session.fsync(out);
            } catch (IOException e) {
                session.abandon();
                throw e;
            } finally {
                connection.disconnect();
            }
            PendingIntent result = PendingIntent.getBroadcast(context, id, new Intent(context, Updater.class),
                    PendingIntent.FLAG_UPDATE_CURRENT | FLAG_MUTABLE);
            session.commit(result.getIntentSender());
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            context.startActivity(confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else if (status != PackageInstaller.STATUS_SUCCESS && status != PackageInstaller.STATUS_FAILURE_ABORTED) {
            fail(context, intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        }
    }

    private static void fail(Context context, String reason) {
        Toast.makeText(context, "Mise à jour impossible : " + reason, Toast.LENGTH_LONG).show();
    }
}
