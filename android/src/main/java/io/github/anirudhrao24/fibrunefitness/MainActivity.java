package io.github.anirudhrao24.fibrunefitness;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.provider.Settings;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String WEB_ROOT = "/app/";
    private static final int PICK_FILE = 1;
    private static final int EXPORT_FILE = 2;
    private static final int CAMERA = 3;
    private static final int NOTIFICATIONS = 4;
    private static final String APP_ORIGIN = "https://" + HOST;
    private static final int MAX_EXPORT_CHARS = 16_000_000;

    private ValueCallback<Uri[]> filePicker;
    private PermissionRequest cameraRequest;
    private String exportBody;
    private CancellationSignal googleRequest;
    private String googleRequestId;
    private JavaScriptReplyProxy notificationReply;
    private WebView web;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        int background = Color.rgb(17, 20, 16);
        getWindow().setStatusBarColor(background);
        getWindow().setNavigationBarColor(background);

        web = new WebView(this);
        web.setBackgroundColor(background);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "FibruneAndroid",
                    Collections.singleton(APP_ORIGIN), (view, message, source, mainFrame, reply) -> {
                        if (mainFrame && isAppOrigin(source) && message.getType() == WebMessageCompat.TYPE_STRING) {
                            handleAppMessage(message.getData(), reply);
                        }
                    });
        }

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (isAppOrigin(url) && url.getPath() != null && url.getPath().startsWith(WEB_ROOT)) {
                    return false;
                }
                if (request.isForMainFrame() && request.hasGesture() && "https".equals(url.getScheme())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, url));
                    } catch (ActivityNotFoundException ignored) {
                        message("No browser is available.");
                    }
                }
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!isAppOrigin(url)) return null;
                String path = url.getPath();
                if (!"GET".equals(request.getMethod()) || path == null ||
                        !path.matches("/app/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+") ||
                        path.endsWith("/.") || path.endsWith("/..")) {
                    return missing();
                }
                try {
                    String asset = path.substring(WEB_ROOT.length());
                    Map<String, String> headers = new HashMap<>();
                    headers.put("X-Content-Type-Options", "nosniff");
                    headers.put("X-Frame-Options", "DENY");
                    headers.put("Referrer-Policy", "strict-origin-when-cross-origin");
                    headers.put("Content-Security-Policy",
                            "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
                            + "img-src 'self' data: blob: https://raw.githubusercontent.com "
                            + "https://lh3.googleusercontent.com https://lh4.googleusercontent.com "
                            + "https://lh5.googleusercontent.com https://lh6.googleusercontent.com; font-src 'self' data:; "
                            + "connect-src https://identitytoolkit.googleapis.com https://securetoken.googleapis.com "
                            + "https://firestore.googleapis.com https://api.github.com; media-src blob:; manifest-src 'self'; "
                            + "frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'");
                    return new WebResourceResponse(
                            mimeType(asset), null, 200, "OK", headers,
                            getAssets().open("web/" + asset));
                } catch (IOException e) {
                    return missing();
                }
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (filePicker != null) filePicker.onReceiveValue(null);
                filePicker = callback;
                try {
                    startActivityForResult(params.createIntent(), PICK_FILE);
                    return true;
                } catch (ActivityNotFoundException ignored) {
                    filePicker = null;
                    return false;
                }
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                if (!isAppOrigin(request.getOrigin()) || cameraRequest != null ||
                        !java.util.Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) {
                    request.deny();
                } else if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    request.grant(new String[] {PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                } else {
                    cameraRequest = request;
                    requestPermissions(new String[] {Manifest.permission.CAMERA}, CAMERA);
                }
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (cameraRequest == request) cameraRequest = null;
            }
        });

        setContentView(web);
        ReminderReceiver.reschedule(this);
        web.loadUrl("https://" + HOST + WEB_ROOT + "index.html");
    }

    private static boolean isAppOrigin(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getHost()) &&
                (url.getPort() == -1 || url.getPort() == 443);
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeType(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".woff")) return "font/woff";
        if (path.endsWith(".png")) return "image/png";
        return "application/octet-stream";
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == NOTIFICATIONS) {
            sendNotificationStatus();
            return;
        }
        if (code != CAMERA || cameraRequest == null) return;
        PermissionRequest request = cameraRequest;
        cameraRequest = null;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[] {PermissionRequest.RESOURCE_VIDEO_CAPTURE});
        } else {
            request.deny();
        }
    }

    private void handleAppMessage(String body, JavaScriptReplyProxy reply) {
        if (body == null || body.length() > MAX_EXPORT_CHARS * 2) return;
        try {
            JSONObject request = new JSONObject(body);
            String action = request.optString("action");
            if ("google".equals(action)) {
                String id = request.optString("requestId");
                if (id.matches("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"))
                    chooseGoogleAccount(id, reply);
            } else if ("cancelGoogle".equals(action)) {
                if (request.optString("requestId").equals(googleRequestId)) cancelGoogleRequest();
            } else if ("export".equals(action)) {
                export(request.optString("filename"), request.optString("body"));
            } else if ("setReminders".equals(action) && body.length() <= 1024) {
                ReminderReceiver.apply(this, request);
            } else if ("clearReminders".equals(action)) {
                ReminderReceiver.clear(this);
            } else if ("notificationStatus".equals(action)) {
                notificationReply = reply;
                sendNotificationStatus();
            } else if ("requestNotifications".equals(action)) {
                notificationReply = reply;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                        checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATIONS);
                } else sendNotificationStatus();
            } else if ("notificationSettings".equals(action)) {
                openSettings(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
            } else if ("backgroundSettings".equals(action)) {
                openSettings(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
            } else if ("testReminder".equals(action)) {
                ReminderReceiver.testReminder(this);
            } else if ("exactRestSettings".equals(action) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                openSettings(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
            }
        } catch (JSONException ignored) {
            // Ignore malformed messages from the app frame.
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        sendNotificationStatus();
    }

    private void openSettings(Intent intent) {
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException ignored) {
            message("Open Fibrune’s settings on this device.");
        }
    }

    private void sendNotificationStatus() {
        if (notificationReply == null) return;
        try {
            notificationReply.postMessage(new JSONObject()
                    .put("type", "fibrune.notifications")
                    .put("enabled", ReminderReceiver.notificationsEnabled(this))
                    .put("exactRest", ReminderReceiver.canScheduleRestExactly(this))
                    .put("backgroundRestricted", ReminderReceiver.backgroundRestricted(this))
                    .put("restChannelBlocked", ReminderReceiver.channelBlocked(this, true))
                    .put("reminderChannelBlocked", ReminderReceiver.channelBlocked(this, false))
                    .toString());
        } catch (JSONException | IllegalStateException ignored) {
            notificationReply = null;
        }
    }

    private void export(String name, String body) {
        if (exportBody != null || body.isEmpty() || body.length() > MAX_EXPORT_CHARS ||
                !name.matches("Fibrune-[A-Za-z0-9-]{1,100}\\.(json|csv)")) return;
        exportBody = body;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(name.endsWith(".json") ? "application/json" : "text/csv");
        intent.putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(intent, EXPORT_FILE);
        } catch (ActivityNotFoundException ignored) {
            exportBody = null;
            message("No file manager is available.");
        }
    }

    private void chooseGoogleAccount(String requestId, JavaScriptReplyProxy reply) {
        if (googleRequest != null) {
            googleResult(reply, requestId, null, "busy");
            return;
        }
        if (BuildConfig.GOOGLE_WEB_CLIENT_ID.isEmpty()) {
            googleResult(reply, requestId, null, "configuration");
            return;
        }
        GetCredentialRequest request = new GetCredentialRequest.Builder()
                .addCredentialOption(new GetSignInWithGoogleOption.Builder(BuildConfig.GOOGLE_WEB_CLIENT_ID)
                        .setNonce(requestId)
                        .build())
                .build();
        googleRequest = new CancellationSignal();
        googleRequestId = requestId;
        try {
            CredentialManager.create(this).getCredentialAsync(
                    this, request, googleRequest, this::runOnUiThread,
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse response) {
                        if (!finishGoogleRequest(requestId)) return;
                        if (!(response.getCredential() instanceof CustomCredential)) {
                            googleResult(reply, requestId, null, "credential");
                            return;
                        }
                        CustomCredential credential = (CustomCredential) response.getCredential();
                        if (!GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                            googleResult(reply, requestId, null, "credential");
                            return;
                        }
                        try {
                            String token = GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken();
                            googleResult(reply, requestId, token, null);
                        } catch (Exception e) {
                            googleResult(reply, requestId, null, "credential");
                        }
                    }

                    @Override
                    public void onError(GetCredentialException error) {
                        if (!finishGoogleRequest(requestId)) return;
                        googleResult(reply, requestId, null,
                                error instanceof GetCredentialCancellationException ? "cancelled" : "unavailable");
                    }
                });
        } catch (RuntimeException error) {
            if (finishGoogleRequest(requestId)) googleResult(reply, requestId, null, "unavailable");
        }
    }

    private boolean finishGoogleRequest(String requestId) {
        if (!requestId.equals(googleRequestId)) return false;
        googleRequest = null;
        googleRequestId = null;
        return true;
    }

    private void cancelGoogleRequest() {
        CancellationSignal pending = googleRequest;
        googleRequest = null;
        googleRequestId = null;
        if (pending != null) pending.cancel();
    }

    private void googleResult(JavaScriptReplyProxy reply, String requestId, String token, String error) {
        if (isDestroyed() || web == null || web.getUrl() == null || !isAppOrigin(Uri.parse(web.getUrl()))) return;
        try {
            JSONObject result = new JSONObject()
                    .put("type", "fibrune.google")
                    .put("requestId", requestId)
                    .put("token", token)
                    .put("error", error);
            reply.postMessage(result.toString());
        } catch (JSONException | IllegalStateException ignored) {
            message("Google sign-in could not finish.");
        }
    }

    @Override
    protected void onDestroy() {
        cancelGoogleRequest();
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PICK_FILE && filePicker != null) {
            ValueCallback<Uri[]> callback = filePicker;
            filePicker = null;
            callback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        } else if (request == EXPORT_FILE) {
            String body = exportBody;
            exportBody = null;
            if (result != RESULT_OK || data == null || data.getData() == null || body == null) return;
            try (OutputStream stream = getContentResolver().openOutputStream(data.getData())) {
                if (stream == null) throw new IOException("No output stream");
                stream.write(body.getBytes(StandardCharsets.UTF_8));
                message("Export saved.");
            } catch (IOException | SecurityException e) {
                message("Could not save this export.");
            }
        }
    }

    private void message(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }
}
