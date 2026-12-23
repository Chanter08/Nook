package com.argoe.nook.android

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.*
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.util.concurrent.TimeUnit

fun obj(vararg pairs: Pair<String, Any?>): JSONObject = JSONObject().apply {
    pairs.forEach { (k,v) -> put(k, v ?: JSONObject.NULL) }
}
fun arr(items: Collection<*>): JSONArray = JSONArray(items)
fun JSONObject.text(key: String, fallback: String = "") = if (isNull(key)) fallback else optString(key, fallback)
fun JSONObject.num(key: String): Double? = optDouble(key, Double.NaN).takeIf { it.isFinite() }
fun JSONObject.rows(key: String) = (optJSONArray(key) ?: JSONArray()).objects()
fun JSONArray.objects(): List<JSONObject> = (0 until length()).mapNotNull { optJSONObject(it) }
fun JSONObject.strings(key: String): List<String> = (optJSONArray(key) ?: JSONArray()).let { a -> (0 until a.length()).map { a.optString(it) } }
fun JSONObject.id() = getInt("id")
fun today() = LocalDate.now().toString()
fun money(n: Double) = java.text.NumberFormat.getCurrencyInstance(java.util.Locale.forLanguageTag("en-MT")).apply { currency = java.util.Currency.getInstance("EUR") }.format(n)
fun number(n: Double) = java.text.DecimalFormat("0.##").format(n)
fun pathEncode(s: String) = java.net.URLEncoder.encode(s, "UTF-8").replace("+", "%20")

class ApiFailure(val status:Int,message:String): IllegalStateException(message)

class NookApi(address: String) {
    val origin = validateOrigin(address)
    companion object {
        private val client = OkHttpClient.Builder().followRedirects(false).followSslRedirects(false)
            .connectTimeout(15, TimeUnit.SECONDS).readTimeout(100, TimeUnit.SECONDS)
            .callTimeout(120, TimeUnit.SECONDS).retryOnConnectionFailure(false).build()
        fun validateOrigin(raw: String): HttpUrl {
            val url = raw.trim().toHttpUrlOrNull() ?: error("Enter the HTTPS address of your private Nook server.")
            require(url.isHttps && url.username.isEmpty() && url.password.isEmpty() && url.encodedPath == "/" &&
                url.query == null && url.fragment == null) { "Use an HTTPS origin without a path, login or query." }
            return url
        }
    }
    suspend fun request(path: String, method: String = "GET", json: Any? = null, multipart: RequestBody? = null, pushToken: String? = null, sessionCookie: String? = null): String = withContext(Dispatchers.IO) {
        require(path.startsWith("/") && !path.startsWith("//")) { "Invalid API path" }
        val url = origin.resolve(path) ?: error("Invalid API path")
        require(url.scheme == origin.scheme && url.host == origin.host && url.port == origin.port)
        val body = multipart ?: json?.toString()?.toRequestBody("application/json".toMediaType())
            ?: if (method == "POST" || method == "PATCH" || method == "PUT") ByteArray(0).toRequestBody(null) else null
        val req = Request.Builder().url(url).header("Accept","application/json").header("Cache-Control","no-store").method(method,body).apply { if(pushToken!=null) header("X-Push-Token",pushToken); if(sessionCookie!=null) header("Cookie",sessionCookie) }.build()
        client.newCall(req).execute().use { response ->
            val raw = response.body?.string().orEmpty()
            if(!response.isSuccessful) throw ApiFailure(response.code, (runCatching { JSONObject(raw).text("message") }.getOrNull()?.takeIf { it.isNotBlank() } ?: "Request failed") + " (HTTP " + response.code + ")")
            raw
        }
    }
    suspend fun get(path: String) = JSONObject(request(path))
    suspend fun list(path: String) = JSONArray(request(path)).objects()
    suspend fun send(path: String, body: JSONObject, method: String = "POST") = JSONObject(request(path,method,body))
    suspend fun upload(path: String, field: String, bytes: ByteArray, extras: Map<String,String> = emptyMap()): JSONObject {
        require(bytes.isNotEmpty() && bytes.size <= 12 * 1024 * 1024) { "Choose an image smaller than 12 MB." }
        val form = MultipartBody.Builder().setType(MultipartBody.FORM).apply {
            extras.forEach { (k,v) -> addFormDataPart(k,v) }
            addFormDataPart(field,"photo.jpg",bytes.toRequestBody("image/jpeg".toMediaType()))
        }.build()
        return JSONObject(request(path,"POST",multipart=form))
    }
}
