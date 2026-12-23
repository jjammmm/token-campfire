# 진짜 마우스, 키보드, 화면 (윈도우). hand.mjs가 한 줄에 하나씩 시키면 하고, 한 줄로 답한다.
# 한 줄은 할 일과 필요한 값들이고 탭으로 나눈다
Add-Type -AssemblyName System.Drawing, System.Windows.Forms, UIAutomationClient, UIAutomationTypes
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
  [DllImport("user32.dll")] public static extern void mouse_event(int what, int x, int y, int data, IntPtr more);
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, int what, IntPtr more);
  [DllImport("ntdll.dll")] public static extern int NtSuspendProcess(IntPtr process);
  [DllImport("ntdll.dll")] public static extern int NtResumeProcess(IntPtr process);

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

# 진짜 마우스처럼 신호를 보내 움직인다. 자리는 화면의 너비와 높이를 65536으로 나눈 눈금으로 적는다
function Move-Mouse([int]$x, [int]$y) {
  $screen = [Windows.Forms.SystemInformation]::PrimaryMonitorSize
  $across = [Math]::Floor($x * 65536 / $screen.Width) + 1
  $down = [Math]::Floor($y * 65536 / $screen.Height) + 1
  [Desk]::mouse_event(0x8001, $across, $down, 0, 0)
}

# 키들을 함께 눌렀다 뗀다. SendKeys로는 윈도우 키를 누를 수 없다
function Press-Keys([byte[]]$keys) {
  foreach ($key in $keys) { [Desk]::keybd_event($key, 0, 0, 0) }
  [Array]::Reverse($keys)
  foreach ($key in $keys) { [Desk]::keybd_event($key, 0, 2, 0) }
}

# 화면의 한 곳을 time밀리초 동안 거듭 찍어 "찍은 수|앞의 것과 달라진 수"
function Watch-Screen([int]$left, [int]$top, [int]$width, [int]$height, [int]$time) {
  $image = [Drawing.Bitmap]::new($width, $height)
  $brush = [Drawing.Graphics]::FromImage($image)
  $all = [Drawing.Rectangle]::new(0, 0, $width, $height)
  $bytes = [byte[]]::new($width * $height * 4)
  $was = ''
  $shots = $changes = 0
  $clock = [Diagnostics.Stopwatch]::StartNew()
  while ($clock.ElapsedMilliseconds -lt $time) {
    $brush.CopyFromScreen($left, $top, 0, 0, $image.Size)
    $bits = $image.LockBits($all, 'ReadOnly', 'Format32bppArgb')
    [Runtime.InteropServices.Marshal]::Copy($bits.Scan0, $bytes, 0, $bytes.Length)
    $image.UnlockBits($bits)
    $now = [Convert]::ToHexString([Security.Cryptography.MD5]::HashData($bytes))
    $shots += 1
    if ($was -and $now -ne $was) { $changes += 1 }
    $was = $now
  }
  "$shots|$changes"
}

# 이름이 name에 맞는 단추나 메뉴 항목의 한가운데 "가로|세로". 작업 표시줄, 거기서 펼친 상자, program의 창에서 찾는다
function Find-Button([string]$name, [string]$program) {
  $any = [Windows.Automation.Condition]::TrueCondition
  $programs = @(Get-Process $program -ErrorAction Ignore | ForEach-Object Id)
  $places = [Windows.Automation.AutomationElement]::RootElement.FindAll('Children', $any) | Where-Object {
    $_.Current.ClassName -in 'Shell_TrayWnd', 'TopLevelWindowForOverflowXamlIsland' -or $_.Current.ProcessId -in $programs
  }
  foreach ($button in $places | ForEach-Object { $_.FindAll('Descendants', $any) }) {
    if ($button.Current.Name -notmatch $name) { continue }
    $box = $button.Current.BoundingRectangle
    return "$([int]($box.X + $box.Width / 2))|$([int]($box.Y + $box.Height / 2))"
  }
}

$autoRun = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' # 로그인할 때 켜지는 앱의 목록
$utf8 = [Text.UTF8Encoding]::new($false)
$orders = [IO.StreamReader]::new([Console]::OpenStandardInput(), $utf8)
[Console]::OutputEncoding = $utf8

while ($null -ne ($line = $orders.ReadLine())) {
  $what = ($line -split "`t")[0]
  $with = @($line -split "`t" | Select-Object -Skip 1)
  $said = switch ($what) {
    'move' { Move-Mouse @with }
    'down' { [Desk]::mouse_event($buttons[$with[0]][0], 0, 0, 0, 0) }
    'up' { [Desk]::mouse_event($buttons[$with[0]][1], 0, 0, 0, 0) }
    'keys' { [Windows.Forms.SendKeys]::SendWait($with[0]) }
    'press' { Press-Keys $with }
    'pause' { [Desk]::NtSuspendProcess((Get-Process -Id $with[0]).Handle) }
    'resume' { [Desk]::NtResumeProcess((Get-Process -Id $with[0]).Handle) }
    'front' { [Desk]::Front() }
    'windows' { [Desk]::Windows(@(Get-Process $with[0] -ErrorAction Ignore | ForEach-Object Id)) }
    'about' { (Get-Item $with[0]).VersionInfo | ForEach-Object { "$($_.FileDescription)|$($_.ProductVersion)" } }
    'cpu' { (Get-Process $with[0] | Measure-Object CPU -Sum).Sum }
    'watch' { Watch-Screen @with }
    'button' { Find-Button @with }
    'login' { $list = Get-Item $autoRun; @($list.GetValueNames() | ForEach-Object { $list.GetValue($_) }) -join "`t" }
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
