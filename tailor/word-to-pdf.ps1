# Saves a .docx as PDF with Microsoft Word, and prints its page count.
# Usage: powershell -File word-to-pdf.ps1 <in.docx> <out.pdf>
param([Parameter(Mandatory)][string]$Docx, [Parameter(Mandatory)][string]$Pdf)
$ErrorActionPreference = "Stop"

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0
try {
  $doc = $word.Documents.Open($Docx, $false, $true) # (path, ConfirmConversions, ReadOnly)
  $pages = $doc.ComputeStatistics(2)                # wdStatisticPages
  $doc.ExportAsFixedFormat($Pdf, 17)                # wdExportFormatPDF
  $doc.Close([ref]0)                                # don't save changes
  Write-Output $pages
}
finally {
  $word.Quit()
  [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($word)
}
