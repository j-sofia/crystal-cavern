using System;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

[assembly: AssemblyTitle("Crystal Cavern")]
[assembly: AssemblyProduct("Crystal Cavern")]
[assembly: AssemblyVersion("2.0.0.0")]

internal static class Launcher
{
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetDefaultDllDirectories(uint flags);

    internal static byte[] Resource(string name)
    {
        using (var source = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        using (var bytes = new MemoryStream())
        {
            source.CopyTo(bytes);
            return bytes.ToArray();
        }
    }

    static string Folder(string parent, string name)
    {
        if (!Path.IsPathRooted(parent))
            throw new IOException("Windows could not locate your local application data folder.");
        var dir = Directory.CreateDirectory(Path.Combine(parent, name));
        if ((dir.Attributes & FileAttributes.ReparsePoint) != 0)
            throw new IOException("Unexpected directory link at " + dir.FullName);
        return dir.FullName;
    }

    // Use only fixed names from our resource list. Publish completed files
    // atomically and never overwrite another process's files.
    static FileStream OpenComponent(string dir, string name)
    {
        string path = Path.Combine(dir, name);
        byte[] bytes = Resource(name);
        if (!File.Exists(path))
        {
            string temp = Path.Combine(dir, Path.GetRandomFileName());
            using (var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                stream.Write(bytes, 0, bytes.Length);
            try { File.Move(temp, path); }
            catch (IOException)
            {
                File.Delete(temp);
                if (!File.Exists(path)) throw;
            }
        }
        if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
            throw new IOException("Unexpected file link at " + path);
        // Verify the same handle that stays read-locked for the game's lifetime.
        var file = File.OpenRead(path);
        try
        {
            using (var reader = new BinaryReader(file, System.Text.Encoding.UTF8, true))
                if (file.Length == bytes.Length && reader.ReadBytes(bytes.Length).SequenceEqual(bytes))
                    return file;
            throw new IOException("A cached component has changed. Rename the following folder and restart the game.\n" + dir);
        }
        catch { file.Dispose(); throw; }
    }

    [STAThread]
    static void Main()
    {
        try
        {
            // Never search the working directory or PATH for native components.
            if (!SetDefaultDllDirectories(0x800)) // LOAD_LIBRARY_SEARCH_SYSTEM32
                throw new System.ComponentModel.Win32Exception();
            string root = Folder(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Crystal Cavern");
            var core = Assembly.Load(Resource("Microsoft.Web.WebView2.Core.dll"));
            AppDomain.CurrentDomain.AssemblyResolve += (sender, args) => args.Name == core.FullName ? core : null;
            string sdk = Folder(root, "WebView2-" + core.GetName().Version + "-x64");
            using (OpenComponent(sdk, "LICENSE.txt"))
            using (OpenComponent(sdk, "NOTICE.txt"))
            using (OpenComponent(sdk, "WebView2Loader.dll"))
                Start(core, sdk, Folder(root, "UserData"));
        }
        catch (Exception error) { Report(error); }
    }

    // Keep WebView2 type resolution out of Main until the resolver is ready.
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Start(Assembly core, string sdk, string profile)
    {
        if (typeof(CoreWebView2Environment).Assembly != core)
            throw new FileLoadException("A conflicting WebView2 assembly was found next to the game.");
        CoreWebView2Environment.SetLoaderDllFolderPath(sdk);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using (var window = new GameWindow(profile)) Application.Run(window);
    }

    internal static void Report(Exception error)
    {
        MessageBox.Show("Crystal Cavern could not open its game window.\n\n" +
            "The Windows edition requires the Microsoft Edge WebView2 Runtime. " +
            "You can also open Crystal Cavern.html directly in Edge or Chrome.\n\n" +
            error.GetBaseException().Message, "Crystal Cavern", MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }
}

internal sealed class GameWindow : Form
{
    // Stable origin for localStorage across moves and upgrades. All page
    // requests are answered in memory, without a server or a file URL.
    const string GameUrl = "https://crystal-cavern.invalid/index.html";
    readonly string profile;
    CoreWebView2Controller controller;
    Rectangle savedBounds;
    FormWindowState savedState;
    bool fullscreen;

    internal GameWindow(string userData)
    {
        profile = userData;
        Text = "Crystal Cavern";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(10, 12, 28);
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(780, 500);
        ClientSize = new Size(1300, 815);
        WindowState = FormWindowState.Maximized;
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        try
        {
            var environment = await CoreWebView2Environment.CreateAsync(null, profile);
            if (IsDisposed) return;
            var view = await environment.CreateCoreWebView2ControllerAsync(Handle);
            if (IsDisposed) { view.Close(); return; }
            controller = view;
            view.DefaultBackgroundColor = BackColor;
            view.AllowExternalDrop = false;
            view.Bounds = ClientRectangle;
            view.IsVisible = true;
            view.AcceleratorKeyPressed += (sender, key) =>
            {
                if (key.VirtualKey != (uint)Keys.F11) return;
                key.Handled = true;
                if (key.KeyEventKind == CoreWebView2KeyEventKind.KeyDown && key.PhysicalKeyStatus.WasKeyDown == 0)
                    BeginInvoke(new MethodInvoker(ToggleFullscreen));
            };
            var page = view.CoreWebView2;
            page.Settings.AreBrowserAcceleratorKeysEnabled = false;
            page.Settings.AreDefaultContextMenusEnabled = false;
            page.Settings.IsZoomControlEnabled = false;
            page.Settings.IsStatusBarEnabled = false;
            page.Settings.AreHostObjectsAllowed = false;
            page.Settings.IsWebMessageEnabled = false;
            page.NewWindowRequested += (sender, args) => args.Handled = true;
            page.NavigationStarting += (sender, args) => args.Cancel = args.Uri != GameUrl;
            byte[] html = Launcher.Resource("game.html");
            page.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All,
                CoreWebView2WebResourceRequestSourceKinds.All);
            page.WebResourceRequested += (sender, args) =>
            {
                args.Response = args.Request.Uri == GameUrl
                    ? environment.CreateWebResourceResponse(new MemoryStream(html, false), 200, "OK",
                        "Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store")
                    : environment.CreateWebResourceResponse(null, 404, "Not Found", "");
            };
            page.Navigate(GameUrl);
            view.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
        }
        catch (Exception error)
        {
            if (IsDisposed) return;
            Launcher.Report(error);
            Close();
        }
    }

    void ToggleFullscreen()
    {
        if (!fullscreen)
        {
            var screen = Screen.FromHandle(Handle);
            savedState = WindowState;
            savedBounds = savedState == FormWindowState.Normal ? Bounds : RestoreBounds;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = screen.Bounds;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = savedBounds;
            WindowState = savedState;
        }
        fullscreen = !fullscreen;
        controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
    }

    protected override void OnResize(EventArgs e)
    {
        base.OnResize(e);
        if (controller == null) return;
        controller.IsVisible = WindowState != FormWindowState.Minimized;
        if (controller.IsVisible) controller.Bounds = ClientRectangle;
    }

    protected override void OnMove(EventArgs e)
    {
        base.OnMove(e);
        if (controller != null) controller.NotifyParentWindowPositionChanged();
    }

    protected override void OnActivated(EventArgs e)
    {
        base.OnActivated(e);
        if (controller != null) controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        if (controller != null) controller.Close();
        controller = null;
        base.OnFormClosed(e);
    }
}
