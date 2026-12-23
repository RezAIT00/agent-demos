# renders strings from hindi.json (UTF-8) to white-on-transparent PNGs, GDI+ shapes Devanagari properly. powershell -File hindi.ps1 json outdir
param([string]$json,[string]$out)
Add-Type -AssemblyName System.Drawing
$l=[System.IO.File]::ReadAllText($json,[System.Text.Encoding]::UTF8)|ConvertFrom-Json
foreach($e in $l){
  $f=New-Object System.Drawing.Font($e.font,[float]$e.size,[System.Drawing.FontStyle]$e.style,[System.Drawing.GraphicsUnit]::Pixel)
  $t=New-Object System.Drawing.Bitmap(8,8);$g=[System.Drawing.Graphics]::FromImage($t);$fmt=[System.Drawing.StringFormat]::GenericTypographic;$s=$g.MeasureString($e.t,$f,4000,$fmt);$g.Dispose();$t.Dispose()
  $b=New-Object System.Drawing.Bitmap([int]($s.Width+40),[int]($s.Height+20));$g=[System.Drawing.Graphics]::FromImage($b);$g.TextRenderingHint=[System.Drawing.Text.TextRenderingHint]::AntiAlias
  $g.DrawString($e.t,$f,[System.Drawing.Brushes]::White,20,10,$fmt);$g.Dispose();$b.Save((Join-Path $out ($e.id+'.png')),[System.Drawing.Imaging.ImageFormat]::Png);$b.Dispose();$f.Dispose()
}
