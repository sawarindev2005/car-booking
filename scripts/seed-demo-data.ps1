# เพิ่มข้อมูลตัวอย่าง (ผู้ใช้ demo, การจอง, ชำระเงิน, รีวิว) ให้หน้าแอดมินมีข้อมูลให้ดู
# ต้องรัน docker compose up ก่อน — รันซ้ำได้ (ข้ามถ้าเคยใส่แล้ว)
$ErrorActionPreference = 'Continue'   # mysql พ่นคำเตือนรหัสผ่านทาง stderr จึงไม่ใช้ Stop; เช็ก $LASTEXITCODE แทน
$sql = Join-Path $PSScriptRoot 'seed-demo-data.sql'
$mysql = 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" carbooking --default-character-set=utf8mb4'

# ส่ง SQL ผ่าน stdin (ASCII ล้วน) เพื่อเลี่ยงปัญหา quote ของ PowerShell 5.1
$exists = "SELECT COUNT(*) FROM users WHERE email='demo1@example.com'" | docker exec -i carbooking-mysql sh -c "$mysql -N" 2>$null
if ($exists -match '^\s*1') { Write-Host 'มีข้อมูลตัวอย่างอยู่แล้ว ข้าม (ล้างด้วย docker compose down -v ถ้าต้องการเริ่มใหม่)'; exit 0 }

# คัดลอกไฟล์เข้า container แล้วให้ mysql อ่านเอง (กันปัญหา encoding ภาษาไทยผ่าน pipe ของ PowerShell)
docker cp $sql carbooking-mysql:/tmp/seed-demo-data.sql
docker exec carbooking-mysql sh -c "$mysql < /tmp/seed-demo-data.sql && rm /tmp/seed-demo-data.sql"
if ($LASTEXITCODE -ne 0) { throw 'ใส่ข้อมูลไม่สำเร็จ' }
Write-Host 'เพิ่มข้อมูลตัวอย่างเรียบร้อย'
