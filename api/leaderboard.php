<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

// Simple same-origin API:
// - GET  ?action=list&limit=10
// - POST action=submit { name, score }
// - POST action=heartbeat { client_id }

$action = $_GET['action'] ?? $_POST['action'] ?? 'list';

$baseDir = dirname(__DIR__);
$dataDir = $baseDir . DIRECTORY_SEPARATOR . 'data';
$dbPath  = $dataDir . DIRECTORY_SEPARATOR . 'leaderboard.sqlite';

if (!is_dir($dataDir)) {
  @mkdir($dataDir, 0775, true);
}

try {
  $pdo = new PDO('sqlite:' . $dbPath, null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  ]);

  // Reduce intermittent SQLITE_BUSY during overlapping reads/writes.
  $pdo->setAttribute(PDO::ATTR_TIMEOUT, 2);
  $pdo->exec('PRAGMA journal_mode = WAL');
  $pdo->exec('PRAGMA synchronous = NORMAL');
  $pdo->exec('PRAGMA busy_timeout = 2000');

  /**
   * Retry wrapper for transient SQLite lock conditions.
   */
  $withRetry = static function (callable $fn) {
    $attempts = 6;
    $sleepUs = 30000; // 30ms
    for ($i = 0; $i < $attempts; $i++) {
      try {
        return $fn();
      } catch (PDOException $e) {
        $msg = $e->getMessage();
        $busy = (stripos($msg, 'SQLITE_BUSY') !== false) || (stripos($msg, 'database is locked') !== false);
        if (!$busy || $i === $attempts - 1) throw $e;
        usleep($sleepUs);
        $sleepUs = min(250000, (int)($sleepUs * 1.8));
      }
    }
    return $fn();
  };

  $withRetry(function () use ($pdo) {
    $pdo->exec(
      'CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        score INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      )'
    );

    $pdo->exec(
      'CREATE TABLE IF NOT EXISTS stats (
        k TEXT PRIMARY KEY,
        v INTEGER NOT NULL
      )'
    );

    $pdo->exec(
      'CREATE TABLE IF NOT EXISTS active_players (
        client_id TEXT PRIMARY KEY,
        last_seen INTEGER NOT NULL
      )'
    );

    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_scores_score_created ON scores(score DESC, created_at ASC)');
    $pdo->exec('CREATE INDEX IF NOT EXISTS idx_active_last_seen ON active_players(last_seen)');
  });

  $activeWindowSec = 60;
  $activeCutoff = time() - $activeWindowSec;

  if ($action === 'list') {
    $limit = (int)($_GET['limit'] ?? 10);
    if ($limit < 1) $limit = 10;
    if ($limit > 50) $limit = 50;

    $rows = $withRetry(function () use ($pdo, $limit) {
      $stmt = $pdo->prepare('SELECT name, score, created_at FROM scores ORDER BY score DESC, created_at ASC LIMIT :limit');
      $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
      $stmt->execute();
      return $stmt->fetchAll();
    });

    $count = $withRetry(function () use ($pdo, $activeCutoff) {
      $prune = $pdo->prepare('DELETE FROM active_players WHERE last_seen < :cutoff');
      $prune->execute([':cutoff' => $activeCutoff]);
      $row = $pdo->query('SELECT COUNT(*) AS c FROM active_players')->fetch();
      return (int)($row['c'] ?? 0);
    });

    $totalGames = $withRetry(function () use ($pdo) {
      $row = $pdo->query("SELECT v FROM stats WHERE k = 'total_games'")->fetch();
      return (int)($row['v'] ?? 0);
    });

    $todayStart = strtotime('today');
    $dailyTop = $withRetry(function () use ($pdo, $todayStart) {
      $stmt = $pdo->prepare('SELECT name, score, created_at FROM scores WHERE created_at >= :todayStart ORDER BY score DESC, created_at ASC LIMIT 5');
      $stmt->execute([':todayStart' => $todayStart]);
      return $stmt->fetchAll();
    });

    $recentGames = $withRetry(function () use ($pdo) {
      $stmt = $pdo->prepare('SELECT name, score, created_at FROM scores ORDER BY created_at DESC LIMIT 5');
      $stmt->execute();
      return $stmt->fetchAll();
    });

    echo json_encode([
      'ok' => true,
      'scores' => $rows,
      'activePlayers' => $count,
      'totalGames' => $totalGames,
      'dailyTop' => $dailyTop,
      'recentGames' => $recentGames,
    ], JSON_UNESCAPED_SLASHES);
    exit;
  }

  if ($action === 'heartbeat') {
    $clientId = (string)($_POST['client_id'] ?? '');
    $clientId = trim($clientId);
    if ($clientId === '' || strlen($clientId) > 80) {
      http_response_code(400);
      echo json_encode(['ok' => false, 'error' => 'client_id_required'], JSON_UNESCAPED_SLASHES);
      exit;
    }

    $count = $withRetry(function () use ($pdo, $clientId, $activeCutoff) {
      $stmt = $pdo->prepare(
        'INSERT INTO active_players (client_id, last_seen)
         VALUES (:client_id, :last_seen)
         ON CONFLICT(client_id) DO UPDATE SET last_seen = excluded.last_seen'
      );
      $stmt->execute([
        ':client_id' => $clientId,
        ':last_seen' => time(),
      ]);

      $prune = $pdo->prepare('DELETE FROM active_players WHERE last_seen < :cutoff');
      $prune->execute([':cutoff' => $activeCutoff]);
      $row = $pdo->query('SELECT COUNT(*) AS c FROM active_players')->fetch();
      return (int)($row['c'] ?? 0);
    });

    echo json_encode(['ok' => true, 'activePlayers' => $count], JSON_UNESCAPED_SLASHES);
    exit;
  }

  if ($action === 'submit') {
    $name = (string)($_POST['name'] ?? '');
    $scoreRaw = $_POST['score'] ?? '';

    $name = trim($name);
    $name = preg_replace('/\s+/', ' ', $name);
    if (function_exists('mb_substr')) {
      $name = mb_substr($name, 0, 20);
    } else {
      $name = substr($name, 0, 20);
    }

    $score = filter_var($scoreRaw, FILTER_VALIDATE_INT);
    if ($score === false) $score = 0;
    if ($score < 0) $score = 0;
    if ($score > 1000000) $score = 1000000;

    if ($name === '') {
      http_response_code(400);
      echo json_encode(['ok' => false, 'error' => 'name_required'], JSON_UNESCAPED_SLASHES);
      exit;
    }

    $withRetry(function () use ($pdo, $name, $score) {
      $stmt = $pdo->prepare('INSERT INTO scores (name, score, created_at) VALUES (:name, :score, :created_at)');
      $stmt->execute([
        ':name' => $name,
        ':score' => $score,
        ':created_at' => time(),
      ]);

      $pdo->exec("INSERT INTO stats (k, v) VALUES ('total_games', 1) ON CONFLICT(k) DO UPDATE SET v = v + 1");
      return true;
    });

    echo json_encode(['ok' => true], JSON_UNESCAPED_SLASHES);
    exit;
  }

  http_response_code(400);
  echo json_encode(['ok' => false, 'error' => 'bad_action'], JSON_UNESCAPED_SLASHES);
} catch (Throwable $e) {
  http_response_code(500);
  error_log('leaderboard.php error: ' . $e->getMessage());
  echo json_encode(['ok' => false, 'error' => 'server_error'], JSON_UNESCAPED_SLASHES);
}

