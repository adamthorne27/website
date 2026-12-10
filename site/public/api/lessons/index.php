<?php

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=300');
header('X-Content-Type-Options: nosniff');

$date = $_GET['date'] ?? '';

if (!is_string($date) || !preg_match('/\A\d{4}-\d{2}-\d{2}\z/', $date)) {
    http_response_code(400);
    echo json_encode(['error' => 'date must use YYYY-MM-DD'], JSON_UNESCAPED_SLASHES);
    exit;
}

$parsed = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
$errors = DateTimeImmutable::getLastErrors();
$invalidDate = $parsed === false
    || ($errors !== false && ($errors['warning_count'] > 0 || $errors['error_count'] > 0))
    || $parsed->format('Y-m-d') !== $date;

if ($invalidDate) {
    http_response_code(400);
    echo json_encode(['error' => 'date must be a valid calendar day'], JSON_UNESCAPED_SLASHES);
    exit;
}

$dayFile = __DIR__ . '/days/' . $date . '.json';

if (is_file($dayFile)) {
    readfile($dayFile);
    exit;
}

echo json_encode(['date' => $date, 'articles' => []], JSON_UNESCAPED_SLASHES);
