package dev.stride.hud

import android.util.Log
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread

/**
 * Lets a window on the computer draw the pretend treadmill.
 *
 * `GET /state` and nothing else: it reports and takes no commands. It listens
 * on the emulator's own loopback, so reaching it takes
 * `adb forward tcp:8750 tcp:8750`.
 */
object SimStateServer {

    private const val PORT = 8750

    fun start() {
        thread(name = "sim-state", isDaemon = true) {
            try {
                ServerSocket(PORT, 8, InetAddress.getByName("127.0.0.1")).use { server ->
                    while (true) {
                        val client = server.accept()
                        // A viewer that hangs up half way is not our problem.
                        try { client.use(::answer) } catch (_: java.io.IOException) {}
                    }
                }
            } catch (e: java.io.IOException) {
                Log.w("Stride", "sim: nothing can watch the board: $e")
            }
        }
    }

    private fun answer(client: Socket) {
        client.soTimeout = 1000
        val input = client.getInputStream().bufferedReader(Charsets.US_ASCII)
        val request = (input.readLine() ?: return).split(" ")
        // Read the headers out, or closing the socket can reset the reply.
        while (!input.readLine().isNullOrEmpty()) { /* none of them matter */ }

        val (status, body) = when {
            request.size < 2 || request[0] != "GET" -> "405 Method Not Allowed" to "{}"
            request[1] != "/state" -> "404 Not Found" to "{}"
            else -> "200 OK" to FitProConnection.board.stateJson(FitProConnection.connected)
        }
        client.getOutputStream().write((
            "HTTP/1.1 $status\r\n" +
            "Content-Type: application/json\r\n" +
            "Content-Length: ${body.length}\r\n" +
            "Cache-Control: no-store\r\n" +
            "Access-Control-Allow-Origin: *\r\n" +
            "Connection: close\r\n\r\n" + body).toByteArray(Charsets.US_ASCII))
    }
}
