"""Pack the offline page into a Windows x64 executable. Run after the HTML build."""

import hashlib
import os
from pathlib import Path
import subprocess
from urllib.request import urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / "build"
SDK = BUILD / "webview.zip"
VERSION = "1.0.2903.40"
DIGEST = "ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74"
CORE = "Microsoft.Web.WebView2.Core.dll"
LOADER = "WebView2Loader.dll"
MANIFEST = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
  <assemblyIdentity version="2.0.0.0" name="CrystalCavern" processorArchitecture="amd64" type="win32"/>
  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v3">
    <security><requestedPrivileges>
      <requestedExecutionLevel level="asInvoker" uiAccess="false"/>
    </requestedPrivileges></security>
  </trustInfo>
  <application xmlns="urn:schemas-microsoft-com:asm.v3">
    <windowsSettings>
      <dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true/pm</dpiAware>
      <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness>
    </windowsSettings>
  </application>
</assembly>
"""


def package(html, icon, output, source=ROOT / "tools" / "Launcher.cs"):
    work = BUILD / "desktop"
    work.mkdir(parents=True, exist_ok=True)
    csc = Path(os.environ["SystemRoot"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    for required in (html, icon, source, csc):
        if not required.is_file():
            raise FileNotFoundError(required)

    if not SDK.exists():
        url = ("https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/"
               f"{VERSION}/microsoft.web.webview2.{VERSION}.nupkg")
        with urlopen(url, timeout=60) as download:
            SDK.write_bytes(download.read())
    if hashlib.sha256(SDK.read_bytes()).hexdigest() != DIGEST:
        raise ValueError(f"Unexpected WebView2 SDK checksum in {SDK}")

    # Only the managed Core assembly and native x64 loader are needed. Keep
    # Microsoft's notices alongside the embedded components in the executable.
    with ZipFile(SDK) as z:
        for member in ("lib/net462/" + CORE, "build/native/x64/" + LOADER,
                       "LICENSE.txt", "NOTICE.txt"):
            (work / Path(member).name).write_bytes(z.read(member))
    (work / "app.manifest").write_text(MANIFEST, encoding="utf-8")
    subprocess.run([
        csc, "/nologo", "/optimize+", "/platform:x64", "/target:winexe",
        "/win32manifest:app.manifest", f"/win32icon:{icon}",
        "/reference:System.Windows.Forms.dll", "/reference:System.Drawing.dll",
        f"/reference:{CORE}", f"/resource:{html},game.html",
        *[f"/resource:{name},{name}" for name in (CORE, LOADER, "LICENSE.txt", "NOTICE.txt")],
        f"/out:{output}", source,
    ], cwd=work, check=True)
    print(f"Created {output} ({output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    package(ROOT / "Crystal Cavern.html", ROOT / "tools/game.ico", ROOT / "Crystal Cavern.exe")
