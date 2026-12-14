<?php
/**
 * AvtoStop — lead form handler.
 * Receives POST from the site forms, validates and delivers the lead:
 *   1) e-mail to LEAD_EMAIL (PHP mail())
 *   2) Telegram (optional): set TG_BOT_TOKEN and TG_CHAT_ID in send-config.php
 * Responds with JSON {ok:true} / {ok:false,error:"..."}.
 */
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('X-Robots-Tag: noindex');

$config = [
    'LEAD_EMAIL'   => 'Avtostop2014@gmail.com',
    'FROM_EMAIL'   => 'no-reply@avtostop.net.ua',
    'TG_BOT_TOKEN' => '',
    'TG_CHAT_ID'   => '',
];
// Optional private overrides (not committed): return ['TG_BOT_TOKEN' => '...', ...];
if (is_file(__DIR__ . '/send-config.php')) {
    $config = array_merge($config, (array) require __DIR__ . '/send-config.php');
}

function fail(int $code, string $msg): void {
    http_response_code($code);
    echo json_encode(['ok' => false, 'error' => $msg], JSON_UNESCAPED_UNICODE);
    exit;
}
function field(string $k, int $max = 300): string {
    $v = isset($_POST[$k]) ? (string) $_POST[$k] : '';
    $v = trim(strip_tags($v));
    $v = preg_replace('/[\r\n\t]+/u', ' ', $v) ?? '';
    return mb_substr($v, 0, $max);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'method');
if (field('website') !== '') { echo json_encode(['ok' => true]); exit; } // honeypot: pretend success

$phone = preg_replace('/[^\d+]/', '', field('phone', 30)) ?? '';
if (!preg_match('/^\+?380\d{9}$/', $phone)) fail(422, 'phone');

// simple rate limit: 5 submissions / 10 minutes per IP
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rlFile = sys_get_temp_dir() . '/avtostop_rl_' . md5($ip);
$hits = is_file($rlFile) ? array_filter(explode(',', (string) file_get_contents($rlFile)), fn($t) => (int) $t > time() - 600) : [];
if (count($hits) >= 5) fail(429, 'rate');
$hits[] = time();
@file_put_contents($rlFile, implode(',', $hits));

$data = [
    'Форма'     => field('form', 80) ?: 'Заявка з сайту',
    "Ім'я"      => field('name', 80),
    'Телефон'   => $phone,
    'Авто'      => field('car', 120),
    'Послуга'   => field('service', 200),
    'Філія'     => field('branch', 40),
    'Час дзвінка' => field('call_time', 40),
    'Сторінка'  => field('page', 300),
];
foreach (['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'] as $k) {
    if (field($k) !== '') $data[$k] = field($k, 200);
}
$data = array_filter($data, fn($v) => $v !== '');

$lines = [];
foreach ($data as $k => $v) $lines[] = "$k: $v";
$text = implode("\n", $lines);
$delivered = false;

// 1) E-mail
$subject = '=?UTF-8?B?' . base64_encode('Нова заявка з сайту AvtoStop: ' . $data['Форма']) . '?=';
$headers = implode("\r\n", [
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'From: AvtoStop <' . $config['FROM_EMAIL'] . '>',
]);
if (function_exists('mail') && @mail($config['LEAD_EMAIL'], $subject, $text . "\n\nЧас: " . date('d.m.Y H:i'), $headers)) {
    $delivered = true;
}

// 2) Telegram
if ($config['TG_BOT_TOKEN'] && $config['TG_CHAT_ID']) {
    $ch = curl_init('https://api.telegram.org/bot' . $config['TG_BOT_TOKEN'] . '/sendMessage');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 8,
        CURLOPT_POSTFIELDS => ['chat_id' => $config['TG_CHAT_ID'], 'text' => "🔧 Нова заявка AvtoStop\n" . $text],
    ]);
    $res = curl_exec($ch);
    if ($res !== false && strpos((string) $res, '"ok":true') !== false) $delivered = true;
    curl_close($ch);
}

if (!$delivered) fail(500, 'delivery');
echo json_encode(['ok' => true]);
