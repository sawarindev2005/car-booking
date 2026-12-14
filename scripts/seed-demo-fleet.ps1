# เพิ่มรถทดลอง 60 คัน + การจองสุ่ม เพื่อทดสอบระบบกับรถจำนวนมาก (ต้องรัน docker compose up และ seed-demo-data ก่อน)
# ใช้:  ./scripts/seed-demo-fleet.ps1           เพิ่ม (รันซ้ำได้ ข้ามถ้ามีแล้ว)
#       ./scripts/seed-demo-fleet.ps1 -Remove   ลบรถทดลองและการจองของรถเหล่านั้นทั้งหมด
param([switch]$Remove)
$ErrorActionPreference = 'Continue'   # mysql พ่นคำเตือนรหัสผ่านทาง stderr จึงไม่ใช้ Stop; เช็ก $LASTEXITCODE แทน
$sql = Join-Path $PSScriptRoot 'seed-demo-fleet.sql'
$mysql = 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" carbooking --default-character-set=utf8mb4'

# ส่ง SQL ผ่าน stdin (ASCII ล้วน) เพื่อเลี่ยงปัญหา quote ของ PowerShell 5.1
function Invoke-Sql([string]$q) { $q | docker exec -i carbooking-mysql sh -c "$mysql -N" 2>$null }

if ($Remove) {
    # ลบลูกก่อนแม่เพราะมี foreign key: รีวิว → ชำระเงิน → การจอง → รูป → รถ (รถทดลองจับด้วยรหัสทะเบียนขึ้นต้น "ทด ")
    # รถทดลองจับด้วยคำอธิบายเฉพาะ (ไฟล์ SQL ถูกคัดลอกเข้า container แล้วให้ mysql อ่านเอง กันภาษาไทยเพี้ยนผ่าน pipe)
    $ids = "SELECT id FROM cars WHERE description = 'รถทดลองสำหรับทดสอบจำนวนรถมาก'"
    $del = @"
SET NAMES utf8mb4;
DELETE r FROM reviews r JOIN bookings b ON b.id = r.booking_id WHERE b.car_id IN ($ids);
DELETE p FROM payments p JOIN bookings b ON b.id = p.booking_id WHERE b.car_id IN ($ids);
DELETE FROM bookings WHERE car_id IN ($ids);
DELETE FROM car_images WHERE car_id IN ($ids);
DELETE FROM cars WHERE id IN ($ids);
"@
    $tmp = Join-Path $env:TEMP 'seed-demo-fleet-remove.sql'
    [IO.File]::WriteAllText($tmp, $del, (New-Object Text.UTF8Encoding($false)))
    docker cp $tmp carbooking-mysql:/tmp/fleet-remove.sql
    docker exec carbooking-mysql sh -c "$mysql < /tmp/fleet-remove.sql && rm /tmp/fleet-remove.sql"
    if ($LASTEXITCODE -ne 0) { throw 'ลบไม่สำเร็จ' }
    Write-Host 'ลบรถทดลองเรียบร้อย'
    exit 0
}

$exists = Invoke-Sql "SELECT COUNT(*) FROM cars WHERE plate_number LIKE '%0001%'"
if (($exists | Select-Object -First 1) -match '^\s*[1-9]') { Write-Host 'มีรถทดลองอยู่แล้ว ข้าม (ลบด้วย -Remove)'; exit 0 }

docker cp $sql carbooking-mysql:/tmp/seed-demo-fleet.sql
docker exec carbooking-mysql sh -c "$mysql < /tmp/seed-demo-fleet.sql && rm /tmp/seed-demo-fleet.sql"
if ($LASTEXITCODE -ne 0) { throw 'ใส่ข้อมูลไม่สำเร็จ' }
Write-Host 'เพิ่มรถทดลอง 60 คันเรียบร้อย'
