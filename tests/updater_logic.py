"""Compila y ejecuta UpdateLogicTest con el JDK (JAVA_HOME o el toolchain local)."""
from pathlib import Path
import os, subprocess, sys, tempfile
ROOT = Path(__file__).resolve().parents[1]
jh = os.environ.get('JAVA_HOME') or str(next((Path.home()/'.aki/tmp/mishi-toolchain/jdk').glob('*/bin/java.exe')).parent.parent)
exe = '.exe' if os.name == 'nt' else ''
out = Path(tempfile.mkdtemp())
src = [ROOT/'app/src/main/java/com/flavio26/peakday/UpdateLogic.java', ROOT/'tests/java/UpdateLogicTest.java']
subprocess.run([str(Path(jh)/'bin'/('javac'+exe)), '-encoding', 'UTF-8', '-d', str(out), *map(str, src)], check=True)
sys.exit(subprocess.run([str(Path(jh)/'bin'/('java'+exe)), '-cp', str(out), 'com.flavio26.peakday.UpdateLogicTest']).returncode)
