# อัปโหลดรูปรถตัวอย่างจาก seed-images/cars/car{id}.jpg เข้าระบบผ่าน API แอดมิน
# ใช้หลังรัน docker compose up ครั้งแรก (หรือหลัง docker compose down -v)
# รถคันไหนมีรูปอยู่แล้วจะข้าม จึงรันซ้ำได้โดยไม่เกิดรูปซ้ำ
#
#   ./scripts/seed-images.ps1
#   ./scripts/seed-images.ps1 -Email admin@carbooking.com -Password 'รหัสผ่านใหม่' -Api http://localhost:8080
param(
  [string]$Api = 'http://localhost:8080',
  [string]$Email = 'admin@carbooking.com',
  [string]$Password = 'Admin@1234'   # รหัสผ่านบัญชีตัวอย่างใน seed (dev) ถ้าเปลี่ยนแล้วให้ส่ง -Password
)

$ErrorActionPreference = 'Stop'
$dir = Join-Path $PSScriptRoot '..\seed-images\cars'

$body = @{ email = $Email; password = $Password } | ConvertTo-Json
$token = (Invoke-RestMethod -Method Post -Uri "$Api/api/auth/login" -ContentType 'application/json' -Body $body).token

Get-ChildItem $dir -Filter 'car*.jpg' | Sort-Object Name | ForEach-Object {
  $id = [int]($_.BaseName -replace '^car', '')
  $car = Invoke-RestMethod -Uri "$Api/api/admin/cars/$id" -Headers @{ Authorization = "Bearer $token" }
  if ($car.primaryImageUrl) { Write-Host "ข้ามรถ #$id ($($car.brand) $($car.model)) มีรูปอยู่แล้ว"; return }
  # curl.exe มากับ Windows 10+ (PowerShell 5.1 ไม่มี -Form จึงใช้ curl แทน)
  $code = curl.exe -s -o NUL -w '%{http_code}' -X POST "$Api/api/admin/cars/$id/images" `
    -H "Authorization: Bearer $token" -F "files=@$($_.FullName);type=image/jpeg"
  Write-Host "รถ #$id ($($car.brand) $($car.model)) <- $($_.Name) : HTTP $code"
}
