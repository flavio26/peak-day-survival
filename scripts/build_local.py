"""Local helper: wires the private toolchain and a private signing key, then runs build.py."""
from pathlib import Path
import os, sys, subprocess, secrets
TC = Path.home()/'.aki/tmp/mishi-toolchain'
jdk = next((TC/'jdk').glob('*/bin/java.exe')).parent.parent
tools = next((TC/'tools').rglob('aapt2.exe')).parent
android = next((TC/'platform').rglob('android.jar'))
private = Path.home()/'.aki/private/peakday'
private.mkdir(parents=True, exist_ok=True)
key = private/'release.jks'
pw = private/'store-password.txt'
if not pw.exists(): pw.write_text(secrets.token_urlsafe(40), encoding='utf-8')
env = os.environ.copy()
env.update(JAVA_HOME=str(jdk), ANDROID_BUILD_TOOLS=str(tools), ANDROID_JAR=str(android),
           PEAKDAY_KEYSTORE=str(key), PEAKDAY_STORE_PASS=pw.read_text(encoding='utf-8').strip())
if not key.exists():
    subprocess.run([str(jdk/'bin/keytool.exe'), '-genkeypair', '-keystore', str(key), '-alias', 'peakday',
        '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10000', '-storepass:env', 'PEAKDAY_STORE_PASS',
        '-keypass:env', 'PEAKDAY_STORE_PASS', '-dname', 'CN=Peak Day Survival, OU=Independent Games, O=flavio26', '-noprompt'],
        env=env, check=True)
subprocess.run([sys.executable, str(Path(__file__).resolve().parent/'build.py')], env=env, check=True)
