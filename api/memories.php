<?php
require_once 'config.php';

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        // Ambil semua data kenangan
        $result = $conn->query("SELECT * FROM memories ORDER BY created_at DESC");
        $memories = [];
        while ($row = $result->fetch_assoc()) {
            $memories[] = [
                'id' => $row['id'],
                'title' => $row['title'],
                'story' => $row['story'],
                'icon' => $row['icon'],
                'lat' => $row['latitude'],
                'lng' => $row['longitude'],
                'date' => date('d/m/Y', strtotime($row['created_at']))
            ];
        }
        echo json_encode($memories);
        break;
        
    case 'POST':
        // Simpan kenangan baru
        $data = json_decode(file_get_contents('php://input'), true);
        
        $stmt = $conn->prepare("INSERT INTO memories (title, story, icon, latitude, longitude) VALUES (?, ?, ?, ?, ?)");
        $stmt->bind_param("sssdd", $data['title'], $data['story'], $data['icon'], $data['lat'], $data['lng']);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true, 'id' => $conn->insert_id]);
        } else {
            echo json_encode(['success' => false, 'error' => $stmt->error]);
        }
        $stmt->close();
        break;
        
    case 'DELETE':
        // Hapus kenangan
        $id = $_GET['id'];
        $stmt = $conn->prepare("DELETE FROM memories WHERE id = ?");
        $stmt->bind_param("i", $id);
        
        if ($stmt->execute()) {
            echo json_encode(['success' => true]);
        } else {
            echo json_encode(['success' => false]);
        }
        $stmt->close();
        break;
        
    default:
        echo json_encode(['error' => 'Method not allowed']);
}

$conn->close();
?>