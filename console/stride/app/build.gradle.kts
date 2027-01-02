import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Broker credentials come from local.properties, which git ignores, rather than
// from constants in the source. A fresh clone therefore builds an app that
// cannot reach the broker until someone supplies them — which is the correct
// failure, and much better than shipping a working password to anyone who
// clones the repo.
val localProps = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}

fun secret(key: String, fallback: String = "") =
    "\"${localProps.getProperty(key, fallback)}\""

android {
    namespace = "dev.stride.hud"
    compileSdk = 34

    buildFeatures { buildConfig = true }

    defaultConfig {
        applicationId = "dev.stride.hud"
        minSdk = 24
        targetSdk = 28
        // Bumped per release, because the About screen is the only place
        // anyone can see which build is on a console, and "0.1-spike · build 1"
        // was still being shown four months and one published repo later.
        //
        // Ours start at 1001, well clear of the original project's, because
        // Android only ever goes up. Raising this is what makes a release:
        // see docs/RELEASING.md.
        versionCode = 1001
        versionName = "1.1.0"

        // Nowhere to look for updates, unless this is the release build below.
        buildConfigField("String", "UPDATE_BASE", "\"\"")

        buildConfigField("String", "MQTT_BROKER", secret("mqtt.broker", ""))
        buildConfigField("String", "MQTT_USER", secret("mqtt.user"))
        buildConfigField("String", "MQTT_PASS", secret("mqtt.pass"))
    }
    /*
     * A release build is what belongs on a treadmill.
     *
     * A debug build carries `android:debuggable="true"`, which lets anything
     * else on the console attach to this process and read its store — the
     * broker password included — and it is what turns on the WebView DevTools
     * socket in MainActivity. Neither is a risk worth taking for a machine
     * that sits in a hallway for years.
     *
     * The signing key is yours and is never in this repo. Generate one:
     *
     *     keytool -genkey -v -keystore ~/stride-release.jks -alias stride \
     *             -keyalg RSA -keysize 4096 -validity 10000
     *
     * then name it in local.properties, alongside the broker credentials:
     *
     *     stride.keystore=/Users/you/stride-release.jks
     *     stride.keystore.password=...
     *     stride.key.alias=stride
     *     stride.key.password=...
     *
     * Without those the release variant gets no signing config at all, and
     * Gradle produces an unsigned APK that adb refuses to install. That is the
     * correct failure: it names what is missing, where a build that quietly
     * fell back to the debug key would ship the thing we are avoiding.
     */
    val keystorePath = localProps.getProperty("stride.keystore", "")
    signingConfigs {
        if (keystorePath.isNotEmpty() && file(keystorePath).exists()) {
            create("release") {
                storeFile = file(keystorePath)
                storePassword = localProps.getProperty("stride.keystore.password", "")
                keyAlias = localProps.getProperty("stride.key.alias", "stride")
                keyPassword = localProps.getProperty("stride.key.password", "")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release")
            // Only this build updates itself. A debug build has another key, so
            // Android would refuse the file anyway. The property is for trying
            // an update against a server on a desk; the release workflow never
            // sets it.
            val updateBase = (findProperty("stride.updateBase") as String?)
                ?: "https://github.com/AEngineer85/strideApp/releases"
            buildConfigField("String", "UPDATE_BASE", "\"$updateBase\"")
        }
        /*
         * STRIDE with a pretend treadmill, for an emulator. See docs/SIMULATOR.md.
         *
         * It installs beside the real app under its own id, so it can never
         * replace it.
         */
        create("sim") {
            initWith(getByName("debug"))
            applicationIdSuffix = ".sim"
            versionNameSuffix = "-sim"
        }
    }

    /*
     * The code that opens the motor board is in src/usb, and only the builds
     * named here compile it. The sim build gets src/sim instead, so there is
     * no switch in it that could reach a real belt by mistake.
     */
    sourceSets {
        getByName("debug").java.srcDir("src/usb/java")
        getByName("release").java.srcDir("src/usb/java")
    }

    lint {
        /*
         * One check, off, with a reason.
         *
         * ExpiredTargetSdkVersion is a Google Play policy: apps published there
         * must target API 33 or higher. This one is installed with adb onto a
         * treadmill console running Android 9 and can never be a Play app, so
         * the policy does not apply — and targetSdk 28 is load-bearing rather
         * than neglect. BootReceiver starts an activity from a background
         * broadcast, which API 29 closed; the Bluetooth permissions in the
         * manifest are the pre-31 set. Raising it would break the console.
         *
         * Everything else lint considers fatal still fails the release build,
         * which is the point of leaving the rest on.
         */
        disable += "ExpiredTargetSdkVersion"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    // Plain Java Paho client — the Android "service" variant needs AndroidX,
    // which this app deliberately avoids.
    implementation("org.eclipse.paho:org.eclipse.paho.client.mqttv3:1.2.5")

    // Draws the QR code on the Strava link screen. One small class, no dependencies.
    implementation("io.nayuki:qrcodegen:1.8.0")

    // Local JVM unit tests. FitPro is pure framing/encoding with no Android or
    // I/O deps, so its contract is testable off-device with plain JUnit.
    testImplementation("junit:junit:4.13.2")
    // Android's own org.json is an empty stub in unit tests.
    testImplementation("org.json:json:20240303")
}
