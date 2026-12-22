package com.nova.launcher;

import android.content.Context;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.BindException;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Petit serveur web pour envoyer des photos depuis un téléphone du même réseau. Il ne vit que le temps de la page
 * « Mes photos », et ne répond qu'à une adresse secrète tirée au hasard, donnée par le QR code.
 */
class PhotoServer implements Closeable {
    private static final int PORT = 8080;
    private static final int MAX_HEADERS = 16 * 1024;
    private static final int MAX_PHOTO = 12 * 1024 * 1024;
    private static final int TIMEOUT = 15000;
    private static final String ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // sans caractères qui se ressemblent

    private final Context context;
    private final ServerSocket server;
    private final String path;
    // Plusieurs : un navigateur garde des connexions ouvertes sans rien y envoyer.
    private final ExecutorService workers = Executors.newFixedThreadPool(8);

    PhotoServer(Context context) throws IOException {
        this.context = context.getApplicationContext();
        SecureRandom random = new SecureRandom();
        StringBuilder token = new StringBuilder("/");
        for (int i = 0; i < 8; i++) token.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        path = token.toString();
        server = listen(localAddress());
        new Thread(this::accept).start();
    }

    String url() {
        return "http://" + server.getInetAddress().getHostAddress() + ":" + server.getLocalPort() + path;
    }

    @Override
    public void close() {
        try {
            server.close();
        } catch (IOException ignored) {
            // déjà fermé
        }
        workers.shutdown(); // laisse finir la photo en cours
    }

    private static ServerSocket listen(InetAddress address) throws IOException {
        try {
            return new ServerSocket(PORT, 10, address);
        } catch (BindException e) {
            return new ServerSocket(0, 10, address); // port déjà pris par une autre appli
        }
    }

    private static InetAddress localAddress() throws IOException {
        for (NetworkInterface network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!network.isUp() || !network.getName().matches("(wlan|eth).*")) continue;
            for (InetAddress address : Collections.list(network.getInetAddresses())) {
                if (address instanceof Inet4Address && address.isSiteLocalAddress()) return address;
            }
        }
        throw new IOException("Pas de réseau local");
    }

    private void accept() {
        while (!server.isClosed()) {
            try {
                Socket socket = server.accept();
                workers.execute(() -> serve(socket));
            } catch (IOException | RuntimeException e) {
                // Fermeture du serveur, ou une connexion ratée : la boucle décide.
            }
        }
    }

    private void serve(Socket socket) {
        try (Socket client = socket) {
            client.setSoTimeout(TIMEOUT);
            InputStream in = new BufferedInputStream(client.getInputStream());
            String[] lines = headers(in).split("\r\n");
            String[] request = lines[0].split(" ");
            OutputStream out = client.getOutputStream();
            if (request.length < 2 || !request[1].equals(path)) {
                reply(out, "404 Not Found", "text/plain", "Adresse expirée : scanne à nouveau le QR code".getBytes(StandardCharsets.UTF_8));
            } else if (request[0].equals("GET")) {
                reply(out, "200 OK", "text/html", read(context.getAssets().open("www/upload.html")));
            } else if (request[0].equals("POST")) {
                receive(in, out, contentLength(lines));
            } else {
                reply(out, "405 Method Not Allowed", "text/plain", new byte[0]);
            }
        } catch (IOException | RuntimeException e) {
            // Connexion coupée ou requête invalide : rien à répondre.
        }
    }

    private void receive(InputStream in, OutputStream out, int length) throws IOException {
        if (length <= 0 || length > MAX_PHOTO) {
            reply(out, "413 Payload Too Large", "text/plain", "Photo trop lourde".getBytes(StandardCharsets.UTF_8));
            return;
        }
        byte[] photo = new byte[length];
        new DataInputStream(in).readFully(photo);
        try {
            Photos.save(context, photo);
            reply(out, "200 OK", "text/plain", new byte[0]);
        } catch (IOException e) {
            reply(out, "400 Bad Request", "text/plain", String.valueOf(e.getMessage()).getBytes(StandardCharsets.UTF_8));
        }
    }

    private static String headers(InputStream in) throws IOException {
        StringBuilder text = new StringBuilder();
        while (text.length() < 4 || !text.substring(text.length() - 4).equals("\r\n\r\n")) {
            int c = in.read();
            if (c < 0 || text.length() > MAX_HEADERS) throw new IOException("Requête invalide");
            text.append((char) c);
        }
        return text.toString();
    }

    private static int contentLength(String[] lines) {
        for (String line : lines) {
            if (line.toLowerCase(Locale.ROOT).startsWith("content-length:")) return Integer.parseInt(line.substring(15).trim());
        }
        return -1;
    }

    private static void reply(OutputStream out, String status, String type, byte[] body) throws IOException {
        out.write(("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "; charset=utf-8\r\nContent-Length: " + body.length
                + "\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(body);
        out.flush();
    }

    private static byte[] read(InputStream in) throws IOException {
        try (InputStream input = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            for (int n; (n = input.read(buffer)) > 0; ) out.write(buffer, 0, n);
            return out.toByteArray();
        }
    }
}
