package com.clipsplit.pro;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public class MainActivity extends BridgeActivity {
    private static class DownloadSession {
        final OutputStream out;
        final Uri mediaUri;
        final File legacyFile;
        final String safeName;

        DownloadSession(OutputStream out, Uri mediaUri, File legacyFile, String safeName) {
            this.out = out;
            this.mediaUri = mediaUri;
            this.legacyFile = legacyFile;
            this.safeName = safeName;
        }
    }

    private final Map<String, DownloadSession> activeDownloads = new ConcurrentHashMap<>();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        if (window != null) {
            // Keep app in standard non-fullscreen mode with visible status & navigation bars
            WindowCompat.setDecorFitsSystemWindows(window, true);
            window.clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
            window.setStatusBarColor(Color.parseColor("#EAF3FF"));
            window.setNavigationBarColor(Color.parseColor("#EAF3FF"));

            WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(window, window.getDecorView());
            if (controller != null) {
                controller.setAppearanceLightStatusBars(true);
                controller.setAppearanceLightNavigationBars(true);
            }
        }

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);

            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

            webView.addJavascriptInterface(new DownloadBridge(), "ClipSplitAndroid");
        }
    }

    @Override
    public void onDestroy() {
        for (String token : activeDownloads.keySet()) {
            cleanupSession(token, true);
        }
        super.onDestroy();
    }

    private String sanitizeFilename(String rawFilename) {
        if (rawFilename == null || rawFilename.trim().isEmpty()) {
            return "clipsplit_export.bin";
        }
        return rawFilename.replaceAll("[^a-zA-Z0-9._-]", "_");
    }

    private void cleanupSession(String token, boolean deleteIncomplete) {
        DownloadSession session = activeDownloads.remove(token);
        if (session == null) return;
        try {
            session.out.close();
        } catch (Exception ignored) {}

        if (deleteIncomplete) {
            try {
                if (session.mediaUri != null) {
                    getContentResolver().delete(session.mediaUri, null, null);
                } else if (session.legacyFile != null && session.legacyFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    session.legacyFile.delete();
                }
            } catch (Exception ignored) {}
        }
    }

    private class DownloadBridge {
        @JavascriptInterface
        public void setKeepScreenOn(boolean keepOn) {
            runOnUiThread(() -> {
                Window window = getWindow();
                if (window == null) return;
                if (keepOn) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface
        public void vibrateTick() {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    v.vibrate(VibrationEffect.createOneShot(45, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    v.vibrate(45);
                }
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String beginDownload(String rawFilename, String mimeType) {
            String safeName = sanitizeFilename(rawFilename);
            String safeMime = (mimeType == null || mimeType.trim().isEmpty())
                ? "application/octet-stream"
                : mimeType;
            String token = UUID.randomUUID().toString();

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE, safeMime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/ClipSplitPro");
                    values.put(MediaStore.Downloads.IS_PENDING, 1);

                    ContentResolver resolver = getContentResolver();
                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) return "";
                    OutputStream out = resolver.openOutputStream(uri);
                    if (out == null) {
                        resolver.delete(uri, null, null);
                        return "";
                    }
                    activeDownloads.put(token, new DownloadSession(out, uri, null, safeName));
                    return token;
                } else {
                    File dir = new File(
                        Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS),
                        "ClipSplitPro"
                    );
                    if (!dir.exists() && !dir.mkdirs()) return "";
                    File outFile = new File(dir, safeName);
                    OutputStream out = new FileOutputStream(outFile);
                    activeDownloads.put(token, new DownloadSession(out, null, outFile, safeName));
                    return token;
                }
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(
                    MainActivity.this,
                    "Download start failed: " + e.getMessage(),
                    Toast.LENGTH_LONG
                ).show());
                return "";
            }
        }

        @JavascriptInterface
        public boolean writeDownloadChunk(String token, String base64Chunk) {
            DownloadSession session = activeDownloads.get(token);
            if (session == null || base64Chunk == null) return false;
            try {
                byte[] chunk = Base64.decode(base64Chunk, Base64.DEFAULT);
                session.out.write(chunk);
                return true;
            } catch (OutOfMemoryError | Exception e) {
                cleanupSession(token, true);
                return false;
            }
        }

        @JavascriptInterface
        public boolean finishDownload(String token) {
            DownloadSession session = activeDownloads.remove(token);
            if (session == null) return false;
            try {
                session.out.flush();
                session.out.close();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && session.mediaUri != null) {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.IS_PENDING, 0);
                    getContentResolver().update(session.mediaUri, values, null, null);
                }
                final String name = session.safeName;
                runOnUiThread(() -> Toast.makeText(
                    MainActivity.this,
                    "Saved to Downloads/ClipSplitPro/" + name,
                    Toast.LENGTH_LONG
                ).show());
                return true;
            } catch (Exception e) {
                try {
                    session.out.close();
                } catch (Exception ignored) {}
                try {
                    if (session.mediaUri != null) {
                        getContentResolver().delete(session.mediaUri, null, null);
                    } else if (session.legacyFile != null && session.legacyFile.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        session.legacyFile.delete();
                    }
                } catch (Exception ignored) {}
                return false;
            }
        }

        @JavascriptInterface
        public void abortDownload(String token) {
            cleanupSession(token, true);
        }

        @JavascriptInterface
        public void saveBase64File(String base64Data, String rawFilename, String mimeType) {
            String token = beginDownload(rawFilename, mimeType);
            if (token.isEmpty()) return;
            if (writeDownloadChunk(token, base64Data)) {
                finishDownload(token);
            }
        }
    }
}
