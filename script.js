// ========== KONFIGURASI API ==========
const API_URL = '/lokus/api/memories.php';

// Data kenangan
let memories = [];
let map;
let currentMarker = null;

// Inisialisasi AOS
AOS.init({
    duration: 800,
    once: true,
    offset: 50
});

// Tunggu halaman siap
document.addEventListener('DOMContentLoaded', function() {
    initMap();
    loadMemoriesFromDatabase();  // ✅ Ganti: ambil dari database
    setupEventListeners();
    
    // Hilangkan splash screen
    setTimeout(() => {
        document.getElementById('splashScreen').style.opacity = '0';
        setTimeout(() => {
            document.getElementById('splashScreen').style.display = 'none';
        }, 800);
    }, 2000);
});

// Inisialisasi peta
function initMap() {
    const defaultLocation = [-2.5, 118.0];
    
    map = L.map('map', {
        zoomControl: false,
        fadeAnimation: true,
        markerZoomAnimation: true
    }).setView(defaultLocation, 5);
    
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        subdomains: 'abcd',
        maxZoom: 19
    }).addTo(map);
    
    map.on('click', function(e) {
        if (currentMarker) {
            map.removeLayer(currentMarker);
        }
        
        const customIcon = L.divIcon({
            className: 'custom-marker',
            html: '<i class="fas fa-map-pin" style="color: var(--accent); font-size: 30px;"></i>',
            iconSize: [30, 30],
            iconAnchor: [15, 30]
        });
        
        currentMarker = L.marker(e.latlng, { icon: customIcon }).addTo(map);
        
        document.getElementById('memoryForm').dataset.lat = e.latlng.lat;
        document.getElementById('memoryForm').dataset.lng = e.latlng.lng;
        
        updateLocationIndicator(e.latlng.lat, e.latlng.lng);
        showToast('📍 Lokasi dipilih, sekarang tulis kenanganmu', 'info');
    });
}

function updateLocationIndicator(lat, lng) {
    const indicator = document.getElementById('locationIndicator');
    indicator.innerHTML = `
        <i class="fas fa-check-circle" style="color: var(--success);"></i>
        <span>Lokasi: ${lat.toFixed(4)}, ${lng.toFixed(4)}</span>
    `;
    indicator.style.background = 'rgba(39, 174, 96, 0.2)';
    indicator.style.borderColor = 'var(--success)';
}

function setupEventListeners() {
    document.getElementById('memoryForm').addEventListener('submit', function(e) {
        e.preventDefault();
        saveMemoryToDatabase();  // ✅ Ganti: simpan ke database
    });
    
    document.getElementById('myLocation').addEventListener('click', getMyLocation);
    document.getElementById('zoomIn').addEventListener('click', () => map.zoomIn());
    document.getElementById('zoomOut').addEventListener('click', () => map.zoomOut());
    
    document.getElementById('exportBtn').addEventListener('click', exportMemories);
    document.getElementById('importBtn').addEventListener('click', () => {
        document.getElementById('importFile').click();
    });
    document.getElementById('resetBtn').addEventListener('click', resetAllMemories);
    document.getElementById('importFile').addEventListener('change', importMemories);
    
    document.getElementById('fabMobile').addEventListener('click', () => {
        document.querySelector('.add-memory-card').scrollIntoView({ behavior: 'smooth' });
    });
}

// ========== FUNGSI DATABASE (BARU) ==========

// Ambil data dari database
async function loadMemoriesFromDatabase() {
    try {
        showToast('📥 Memuat data dari server...', 'info');
        
        const response = await fetch(API_URL);
        const data = await response.json();
        
        // Hapus semua marker lama
        memories.forEach(m => {
            if (m.marker) map.removeLayer(m.marker);
        });
        
        // Update array memories dengan data dari database
        memories = data.map(item => ({
            id: item.id,
            title: item.title,
            story: item.story,
            icon: item.icon,
            lat: parseFloat(item.lat),
            lng: parseFloat(item.lng),
            date: item.date,
            marker: null
        }));
        
        // Tambah marker ke peta
        memories.forEach(memory => {
            addMarkerToMap(memory);
        });
        
        displayMemoriesList();
        updateMemoryCount();
        
        console.log('✅ Loaded', memories.length, 'memories from database');
        showToast(`📥 ${memories.length} kenangan dimuat dari server`, 'success');
        
    } catch (error) {
        console.error('Error loading from database:', error);
        showToast('❌ Gagal memuat data dari server', 'error');
    }
}

// Simpan ke database
async function saveMemoryToDatabase() {
    const title = document.getElementById('title').value;
    const story = document.getElementById('story').value;
    const icon = document.querySelector('input[name="icon"]:checked').value;
    const lat = parseFloat(document.getElementById('memoryForm').dataset.lat);
    const lng = parseFloat(document.getElementById('memoryForm').dataset.lng);
    
    if (!lat || !lng) {
        showToast('❌ Klik di peta untuk pilih lokasi!', 'error');
        return;
    }
    
    const btn = document.getElementById('saveButton');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menyimpan ke server...';
    btn.disabled = true;
    
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, story, icon, lat, lng })
        });
        
        const result = await response.json();
        console.log('Server response:', result);
        
        if (result.success) {
            // Reload data dari database
            await loadMemoriesFromDatabase();
            resetForm();
            showToast('✨ Kenangan tersimpan di server!', 'success');
        } else {
            showToast('❌ Gagal menyimpan: ' + (result.error || 'Unknown error'), 'error');
        }
    } catch (error) {
        console.error('Save error:', error);
        showToast('❌ Gagal menyimpan ke server', 'error');
    }
    
    btn.innerHTML = originalText;
    btn.disabled = false;
}

// Hapus dari database
async function deleteMemoryFromDatabase(id) {
    if (!confirm('Yakin ingin menghapus kenangan ini dari Lokus?')) return;
    
    try {
        const response = await fetch(`${API_URL}?id=${id}`, { method: 'DELETE' });
        const result = await response.json();
        
        if (result.success) {
            await loadMemoriesFromDatabase();  // Reload ulang data
            showToast('🗑️ Kenangan dihapus dari server', 'info');
        } else {
            showToast('❌ Gagal menghapus', 'error');
        }
    } catch (error) {
        console.error('Delete error:', error);
        showToast('❌ Gagal menghapus dari server', 'error');
    }
}

// ========== FUNGSI YANG TIDAK BERUBAH (TAPI DIPANGGIL ULANG) ==========

function addMarkerToMap(memory) {
    const customIcon = L.divIcon({
        className: 'memory-marker',
        html: `<div class="marker-emoji">${memory.icon}</div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -40]
    });
    
    const marker = L.marker([memory.lat, memory.lng], { icon: customIcon }).addTo(map);
    
    const popupContent = `
        <div class="memory-popup">
            <div class="popup-icon">${memory.icon}</div>
            <h3 class="popup-title">${memory.title}</h3>
            <p class="popup-story">${memory.story}</p>
            <div class="popup-footer">
                <span class="popup-date">${memory.date}</span>
                <button class="popup-btn" onclick="focusMemory(${memory.id})">
                    <i class="fas fa-location-arrow"></i>
                </button>
            </div>
        </div>
    `;
    
    marker.bindPopup(popupContent, {
        className: 'custom-popup',
        maxWidth: 250
    });
    
    memory.marker = marker;
}

function displayMemoriesList() {
    const container = document.getElementById('memoriesContainer');
    
    if (memories.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-map-pin"></i>
                <p>Belum ada kenangan di Lokus</p>
                <small>Klik peta dan simpan ceritamu ✨</small>
            </div>
        `;
        return;
    }
    
    const sortedMemories = [...memories].reverse();
    
    let html = '';
    sortedMemories.forEach(memory => {
        html += `
            <div class="memory-item" onclick="focusMemory(${memory.id})" data-aos="fade-up">
                <div class="memory-item-header">
                    <span class="memory-icon">${memory.icon}</span>
                    <span class="memory-title">${memory.title}</span>
                    <span class="memory-date">${memory.date}</span>
                </div>
                <p class="memory-story">${memory.story}</p>
                <div class="memory-location">
                    <i class="fas fa-map-marker-alt"></i>
                    ${memory.lat.toFixed(4)}, ${memory.lng.toFixed(4)}
                </div>
                <div class="memory-actions">
                    <button class="btn-edit" onclick="editMemory(${memory.id}); event.stopPropagation();">
                        <i class="fas fa-edit"></i> Edit
                    </button>
                    <button class="btn-delete" onclick="deleteMemoryFromDatabase(${memory.id}); event.stopPropagation();">
                        <i class="fas fa-trash"></i> Hapus
                    </button>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
    AOS.refresh();
}

function focusMemory(id) {
    const memory = memories.find(m => m.id === id);
    if (memory) {
        map.setView([memory.lat, memory.lng], 16, {
            animate: true,
            duration: 1
        });
        
        setTimeout(() => {
            if (memory.marker) {
                memory.marker.openPopup();
            }
        }, 500);
    }
}

async function editMemory(id) {
    const memory = memories.find(m => m.id === id);
    if (memory) {
        document.getElementById('title').value = memory.title;
        document.getElementById('story').value = memory.story;
        
        const radioIcon = document.querySelector(`input[name="icon"][value="${memory.icon}"]`);
        if (radioIcon) radioIcon.checked = true;
        
        document.getElementById('memoryForm').dataset.lat = memory.lat;
        document.getElementById('memoryForm').dataset.lng = memory.lng;
        
        updateLocationIndicator(memory.lat, memory.lng);
        
        if (currentMarker) map.removeLayer(currentMarker);
        const customIcon = L.divIcon({
            className: 'custom-marker',
            html: '<i class="fas fa-map-pin" style="color: var(--accent); font-size: 30px;"></i>',
            iconSize: [30, 30],
            iconAnchor: [15, 30]
        });
        currentMarker = L.marker([memory.lat, memory.lng], { icon: customIcon }).addTo(map);
        map.setView([memory.lat, memory.lng], 16);
        
        await deleteMemoryFromDatabase(id);
        showToast('✏️ Silakan edit kenangan', 'info');
    }
}

function getMyLocation() {
    if (navigator.geolocation) {
        showToast('📍 Mencari lokasi Anda...', 'info');
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                map.setView([latitude, longitude], 16);
                const customIcon = L.divIcon({
                    className: 'custom-marker',
                    html: '<i class="fas fa-user" style="color: var(--accent); font-size: 30px;"></i>',
                    iconSize: [30, 30],
                    iconAnchor: [15, 30]
                });
                L.marker([latitude, longitude], { icon: customIcon })
                    .addTo(map)
                    .bindPopup('<b>📍 Kamu di sini!</b>')
                    .openPopup();
                showToast('✅ Lokasi ditemukan!', 'success');
            },
            (error) => showToast('❌ Gagal mendapatkan lokasi', 'error')
        );
    } else {
        showToast('❌ Browser tidak mendukung geolokasi', 'error');
    }
}

function exportMemories() {
    const dataStr = JSON.stringify(memories, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportName = `lokus-${new Date().toISOString().slice(0,10)}.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportName);
    linkElement.click();
    showToast('📥 Data Lokus berhasil diekspor!', 'success');
}

function importMemories(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const imported = JSON.parse(e.target.result);
            if (Array.isArray(imported)) {
                showToast('📤 Mengimpor data...', 'info');
                for (const mem of imported) {
                    await fetch(API_URL, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            title: mem.title,
                            story: mem.story,
                            icon: mem.icon,
                            lat: mem.lat,
                            lng: mem.lng
                        })
                    });
                }
                await loadMemoriesFromDatabase();
                showToast('📤 Data berhasil diimpor!', 'success');
            }
        } catch (error) {
            showToast('❌ File tidak valid', 'error');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

async function resetAllMemories() {
    if (confirm('⚠️ Semua kenangan akan hilang dari server! Yakin?')) {
        for (const memory of memories) {
            await fetch(`${API_URL}?id=${memory.id}`, { method: 'DELETE' });
        }
        await loadMemoriesFromDatabase();
        resetForm();
        showToast('🗑️ Semua kenangan dihapus dari server', 'info');
    }
}

function updateMemoryCount() {
    document.getElementById('memoryCount').textContent = memories.length;
}

function resetForm() {
    document.getElementById('memoryForm').reset();
    document.getElementById('memoryForm').dataset.lat = '';
    document.getElementById('memoryForm').dataset.lng = '';
    document.querySelector('input[name="icon"][value="❤️"]').checked = true;
    const indicator = document.getElementById('locationIndicator');
    indicator.innerHTML = `<i class="fas fa-map-marker-alt"></i><span>Klik di peta untuk pilih lokasi</span>`;
    indicator.style.background = 'rgba(230, 126, 34, 0.2)';
    indicator.style.borderColor = 'var(--accent)';
    if (currentMarker) {
        map.removeLayer(currentMarker);
        currentMarker = null;
    }
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.innerHTML = `
        <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}" 
           style="color: ${type === 'success' ? 'var(--success)' : type === 'error' ? 'var(--danger)' : 'var(--accent)'}"></i>
        <span>${message}</span>
    `;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

// CSS untuk marker
const style = document.createElement('style');
style.textContent = `
    .memory-marker { background: none; border: none; }
    .marker-emoji { font-size: 35px; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.3)); transition: transform 0.2s; animation: floatMarker 3s infinite; }
    .marker-emoji:hover { transform: scale(1.2); }
    @keyframes floatMarker { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
    .custom-popup .leaflet-popup-content-wrapper { background: white; border-radius: 20px; box-shadow: var(--shadow-lg); border: 2px solid var(--accent); overflow: hidden; }
    .custom-popup .leaflet-popup-tip { background: white; border: 2px solid var(--accent); }
    .memory-popup { text-align: center; padding: 10px; }
    .popup-icon { font-size: 50px; margin-bottom: 10px; animation: bounce 2s infinite; }
    .popup-title { font-family: var(--font-display); color: var(--primary-dark); margin-bottom: 8px; }
    .popup-story { color: #666; font-size: 13px; line-height: 1.5; margin-bottom: 12px; max-height: 100px; overflow-y: auto; }
    .popup-footer { display: flex; align-items: center; justify-content: space-between; border-top: 1px solid #eee; padding-top: 10px; }
    .popup-date { font-size: 11px; color: #999; }
    .popup-btn { width: 35px; height: 35px; border: none; background: var(--accent); color: white; border-radius: 10px; cursor: pointer; transition: var(--transition); }
    .popup-btn:hover { background: var(--accent-light); transform: scale(1.1); }
`;
document.head.appendChild(style);

// Export fungsi ke global
window.focusMemory = focusMemory;
window.deleteMemoryFromDatabase = deleteMemoryFromDatabase;
window.editMemory = editMemory;
