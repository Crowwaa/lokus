<?php
header("Content-Type: application/json");
header("Access-Control-Allow-Origin: *");

// Konfigurasi database
$host = "localhost";
$user = "lokus_user";
$password = "Lokus123!";
$database = "lokus_db";

// Koneksi ke database
$conn = new mysqli($host, $user, $password, $database);

// Cek koneksi
if ($conn->connect_error) {
    die(json_encode(["error" => "Database connection failed: " . $conn->connect_error]));
}

// Set charset
$conn->set_charset("utf8mb4");
?>