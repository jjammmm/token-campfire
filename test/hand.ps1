# 진짜 마우스, 키보드, 화면 (윈도우). test/real.mjs가 한 줄에 하나씩 시키면 하고, 한 줄로 답한다.
# 한 줄은 할 일과 필요한 값들이고 탭으로 나눈다
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @'
using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;

public static class Desk {
  struct Box { public int Left, Top, Right, Bottom; }
  delegate bool Each(IntPtr window, IntPtr more);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each each, IntPtr more);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out int process);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window, out Box box);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int size);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(int what, int x, int y, int data, IntPtr more);

  static string Title(IntPtr window) {
    var text = new StringBuilder(200);
    GetWindowText(window, text, text.Capacity);
    return text.ToString();
  }

  public static string Front() { return Title(GetForegroundWindow()); }

  // 그 프로그램들의 보이는 창마다 "제목|왼쪽|위|오른쪽|아래"
  public static string Windows(int[] programs) {
    var found = new List<string>();
    EnumWindows((window, more) => {
      int program;
      Box box;
      GetWindowThreadProcessId(window, out program);
      if (programs.Contains(program) && IsWindowVisible(window) && GetWindowRect(window, out box))
        found.Add(string.Join("|", Title(window), box.Left, box.Top, box.Right, box.Bottom));
      return true;
    }, IntPtr.Zero);
    return string.Join("\t", found);
  }
}
'@

$buttons = @{ left = 2, 4; right = 8, 16 } # 누를 때와 뗄 때의 번호
$utf8 = [Text.UTF8Encoding]::new($false)
$orders = [IO.StreamReader]::new([Console]::OpenStandardInput(), $utf8)
[Console]::OutputEncoding = $utf8

while ($null -ne ($line = $orders.ReadLine())) {
  $what = ($line -split "`t")[0]
  $with = @($line -split "`t" | Select-Object -Skip 1)
  $said = switch ($what) {
    'move' { [Desk]::SetCursorPos($with[0], $with[1]) }
    'down' { [Desk]::mouse_event($buttons[$with[0]][0], 0, 0, 0, 0) }
    'up' { [Desk]::mouse_event($buttons[$with[0]][1], 0, 0, 0, 0) }
    'keys' { [Windows.Forms.SendKeys]::SendWait($with[0]) }
    'front' { [Desk]::Front() }
    'windows' { [Desk]::Windows(@(Get-Process $with[0] -ErrorAction Ignore | ForEach-Object Id)) }
    'about' { (Get-Item $with[0]).VersionInfo | ForEach-Object { "$($_.FileDescription)|$($_.ProductVersion)" } }
    'icon' { [Drawing.Icon]::ExtractAssociatedIcon($with[0]).ToBitmap().Save($with[1]) }
    'shoot' {
      $size = [Windows.Forms.SystemInformation]::VirtualScreen.Size
      $image = [Drawing.Bitmap]::new($size.Width, $size.Height)
      [Drawing.Graphics]::FromImage($image).CopyFromScreen(0, 0, 0, 0, $size)
      $image.Save($with[0])
    }
  }
  [Console]::WriteLine("$said")
}
