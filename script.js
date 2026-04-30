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
    loadMemories();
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
    // Koordinat default (Indonesia)
    const defaultLocation = [-2.5, 118.0];
    
    // Buat peta dengan styling kustom
    map = L.map('map', {
        zoomControl: false,
        fadeAnimation: true,
        markerZoomAnimation: true
    }).setView(defaultLocation, 5);
    
    // Tile layer dengan tema yang cocok
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        subdomains: 'abcd',
        maxZoom: 19
    }).addTo(map);
    
    // Event klik pada peta
    map.on('click', function(e) {
        if (currentMarker) {
            map.removeLayer(currentMarker);
        }
        
        // Buat marker kustom
        const customIcon = L.divIcon({
            className: 'custom-marker',
            html: '<i class="fas fa-map-pin" style="color: var(--accent); font-size: 30px;"></i>',
            iconSize: [30, 30],
            iconAnchor: [15, 30]
        });
        
        currentMarker = L.marker(e.latlng, { icon: customIcon }).addTo(map);
        
        // Simpan koordinat
        document.getElementById('memoryForm').dataset.lat = e.latlng.lat;
        document.getElementById('memoryForm').dataset.lng = e.latlng.lng;
        
        // Update indicator
        updateLocationIndicator(e.latlng.lat, e.latlng.lng);
        
        showToast('📍 Lokasi dipilih, sekarang tulis kenanganmu', 'info');
    });
}

// Update location indicator
function updateLocationIndicator(lat, lng) {
    const indicator = document.getElementById('locationIndicator');
    indicator.innerHTML = `
        <i class="fas fa-check-circle" style="color: var(--success);"></i>
        <span>Lokasi: ${lat.toFixed(4)}, ${lng.toFixed(4)}</span>
    `;
    indicator.style.background = 'rgba(39, 174, 96, 0.2)';
    indicator.style.borderColor = 'var(--success)';
}

// Setup event listeners
function setupEventListeners() {
    // Form submit
    document.getElementById('memoryForm').addEventListener('submit', function(e) {
        e.preventDefault();
        saveMemory();
    });
    
    // Tombol kontrol peta
    document.getElementById('myLocation').addEventListener('click', getMyLocation);
    document.getElementById('zoomIn').addEventListener('click', () => map.zoomIn());
    document.getElementById('zoomOut').addEventListener('click', () => map.zoomOut());
    
    // Export/Import
    document.getElementById('exportBtn').addEventListener('click', exportMemories);
    document.getElementById('importBtn').addEventListener('click', () => {
        document.getElementById('importFile').click();
    });
    document.getElementById('resetBtn').addEventListener('click', resetAllMemories);
    document.getElementById('importFile').addEventListener('change', importMemories);
    
    // FAB Mobile
    document.getElementById('fabMobile').addEventListener('click', () => {
        document.querySelector('.add-memory-card').scrollIntoView({ behavior: 'smooth' });
    });
}

// Simpan kenangan
function saveMemory() {
    const title = document.getElementById('title').value;
    const story = document.getElementById('story').value;
    const icon = document.querySelector('input[name="icon"]:checked').value;
    
    const lat = parseFloat(document.getElementById('memoryForm').dataset.lat);
    const lng = parseFloat(document.getElementById('memoryForm').dataset.lng);
    
    if (!lat || !lng) {
        showToast('❌ Klik di peta untuk pilih lokasi!', 'error');
        return;
    }
    
    // Animasi button
    const btn = document.getElementById('saveButton');
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menyimpan...';
    btn.disabled = true;
    
    setTimeout(() => {
        const memory = {
            id: Date.now(),
            title: title,
            story: story,
            icon: icon,
            lat: lat,
            lng: lng,
            date: new Date().toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric'
            })
        };
        
        memories.push(memory);
        saveToLocalStorage();
        addMarkerToMap(memory);
        displayMemoriesList();
        resetForm();
        updateMemoryCount();
        
        showToast('✨ Kenangan tersimpan di Lokus!', 'success');
        
        btn.innerHTML = '<i class="fas fa-save"></i> Simpan ke Lokus';
        btn.disabled = false;
    }, 500);
}

// Tambah marker ke peta
function addMarkerToMap(memory) {
    // Ikon kustom berdasarkan emoji
    const customIcon = L.divIcon({
        className: 'memory-marker',
        html: `<div class="marker-emoji">${memory.icon}</div>`,
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -40]
    });
    
    const marker = L.marker([memory.lat, memory.lng], { icon: customIcon }).addTo(map);
    
    // Popup kustom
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

// Tampilkan daftar kenangan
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
                    <button class="btn-delete" onclick="deleteMemory(${memory.id}); event.stopPropagation();">
                        <i class="fas fa-trash"></i> Hapus
                    </button>
                </div>
            </div>
        `;
    });
    
    container.innerHTML = html;
    
    // Refresh AOS
    AOS.refresh();
}

// Fokus ke kenangan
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

// Hapus kenangan
function deleteMemory(id) {
    if (confirm('Yakin ingin menghapus kenangan ini dari Lokus?')) {
        const memoryIndex = memories.findIndex(m => m.id === id);
        
        if (memoryIndex !== -1) {
            if (memories[memoryIndex].marker) {
                map.removeLayer(memories[memoryIndex].marker);
            }
            
            memories.splice(memoryIndex, 1);
            saveToLocalStorage();
            displayMemoriesList();
            updateMemoryCount();
            
            showToast('🗑️ Kenangan dihapus', 'info');
        }
    }
}

// Edit kenangan
function editMemory(id) {
    const memory = memories.find(m => m.id === id);
    if (memory) {
        document.getElementById('title').value = memory.title;
        document.getElementById('story').value = memory.story;
        
        const radioIcon = document.querySelector(`input[name="icon"][value="${memory.icon}"]`);
        if (radioIcon) {
            radioIcon.checked = true;
        }
        
        document.getElementById('memoryForm').dataset.lat = memory.lat;
        document.getElementById('memoryForm').dataset.lng = memory.lng;
        
        updateLocationIndicator(memory.lat, memory.lng);
        
        if (currentMarker) {
            map.removeLayer(currentMarker);
        }
        
        const customIcon = L.divIcon({
            className: 'custom-marker',
            html: '<i class="fas fa-map-pin" style="color: var(--accent); font-size: 30px;"></i>',
            iconSize: [30, 30],
            iconAnchor: [15, 30]
        });
        
        currentMarker = L.marker([memory.lat, memory.lng], { icon: customIcon }).addTo(map);
        
        map.setView([memory.lat, memory.lng], 16);
        
        deleteMemory(id);
        
        showToast('✏️ Silakan edit kenangan', 'info');
    }
}

// Dapatkan lokasi user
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
            (error) => {
                showToast('❌ Gagal mendapatkan lokasi', 'error');
            }
        );
    } else {
        showToast('❌ Browser tidak mendukung geolokasi', 'error');
    }
}

// Export memories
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

// Import memories
function importMemories(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const imported = JSON.parse(e.target.result);
            
            if (Array.isArray(imported)) {
                // Hapus semua marker lama
                memories.forEach(m => {
                    if (m.marker) map.removeLayer(m.marker);
                });
                
                memories = imported;
                
                // Buat ulang marker
                memories.forEach(memory => {
                    addMarkerToMap(memory);
                });
                
                saveToLocalStorage();
                displayMemoriesList();
                updateMemoryCount();
                
                showToast('📤 Data berhasil diimpor!', 'success');
            }
        } catch (error) {
            showToast('❌ File tidak valid', 'error');
        }
    };
    reader.readAsText(file);
    
    // Reset input
    event.target.value = '';
}

// Reset semua kenangan
function resetAllMemories() {
    if (confirm('⚠️ Semua kenangan akan hilang! Yakin?')) {
        memories.forEach(m => {
            if (m.marker) map.removeLayer(m.marker);
        });
        
        memories = [];
        localStorage.removeItem('lokusMemories');
        displayMemoriesList();
        updateMemoryCount();
        resetForm();
        
        showToast('🗑️ Semua kenangan dihapus', 'info');
    }
}

// Update memory count
function updateMemoryCount() {
    document.getElementById('memoryCount').textContent = memories.length;
}

// Reset form
function resetForm() {
    document.getElementById('memoryForm').reset();
    document.getElementById('memoryForm').dataset.lat = '';
    document.getElementById('memoryForm').dataset.lng = '';
    document.querySelector('input[name="icon"][value="❤️"]').checked = true;
    
    const indicator = document.getElementById('locationIndicator');
    indicator.innerHTML = `
        <i class="fas fa-map-marker-alt"></i>
        <span>Klik di peta untuk pilih lokasi</span>
    `;
    indicator.style.background = 'rgba(230, 126, 34, 0.2)';
    indicator.style.borderColor = 'var(--accent)';
    
    if (currentMarker) {
        map.removeLayer(currentMarker);
        currentMarker = null;
    }
}

// Show toast notification
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    
    let icon = '✅';
    if (type === 'error') icon = '❌';
    if (type === 'info') icon = 'ℹ️';
    if (type === 'success') icon = '✨';
    
    toast.innerHTML = `
        <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}" 
           style="color: ${type === 'success' ? 'var(--success)' : type === 'error' ? 'var(--danger)' : 'var(--accent)'}"></i>
        <span>${message}</span>
    `;
    
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Simpan ke localStorage
function saveToLocalStorage() {
    const memoriesData = memories.map(m => ({
        id: m.id,
        title: m.title,
        story: m.story,
        icon: m.icon,
        lat: m.lat,
        lng: m.lng,
        date: m.date
    }));
    
    localStorage.setItem('lokusMemories', JSON.stringify(memoriesData));
}

// Muat dari localStorage
function loadMemories() {
    const saved = localStorage.getItem('lokusMemories');
    
    if (saved) {
        try {
            const memoriesData = JSON.parse(saved);
            
            memories = memoriesData.map(data => ({
                ...data,
                marker: null
            }));
            
            memories.forEach(memory => {
                if (map) {
                    addMarkerToMap(memory);
                }
            });
            
            displayMemoriesList();
            updateMemoryCount();
            
        } catch (error) {
            console.error('Gagal memuat data:', error);
        }
    } else {
        // Data contoh untuk pertama kali
        addSampleMemories();
    }
}

// Tambah data contoh
function addSampleMemories() {
    const samples = [
        {
            id: 1,
            title: "Pertama Kali Bertemu",
            story: "Di sini kita pertama kali bertemu, hujan turun tapi hati hangat.",
            icon: "❤️",
            lat: -6.2146,
            lng: 106.8451,
            date: "12 Maret 2023"
        },
        {
            id: 2,
            title: "Kopi Kenangan",
            story: "Ngopi sambil lihat matahari terbenam. Cerita tentang masa depan.",
            icon: "☕",
            lat: -6.2646,
            lng: 106.8351,
            date: "25 Juli 2023"
        },
        {
            id: 3,
            title: "Liburan Keluarga",
            story: "Liburan pertama setelah sekian lama. Penuh tawa.",
            icon: "🏠",
            lat: -8.4095,
            lng: 115.1889,
            date: "3 Januari 2024"
        }
    ];
    
    memories = samples;
    memories.forEach(memory => {
        if (map) {
            addMarkerToMap(memory);
        }
    });
    
    saveToLocalStorage();
    displayMemoriesList();
    updateMemoryCount();
}

// Tambah CSS kustom untuk marker
const style = document.createElement('style');
style.textContent = `
    .memory-marker {
        background: none;
        border: none;
    }
    
    .marker-emoji {
        font-size: 35px;
        filter: drop-shadow(0 4px 8px rgba(0,0,0,0.3));
        transition: transform 0.2s;
        animation: floatMarker 3s infinite;
    }
    
    .marker-emoji:hover {
        transform: scale(1.2);
    }
    
    @keyframes floatMarker {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-5px); }
    }
    
    .custom-popup .leaflet-popup-content-wrapper {
        background: white;
        border-radius: 20px;
        box-shadow: var(--shadow-lg);
        border: 2px solid var(--accent);
        overflow: hidden;
    }
    
    .custom-popup .leaflet-popup-tip {
        background: white;
        border: 2px solid var(--accent);
    }
    
    .memory-popup {
        text-align: center;
        padding: 10px;
    }
    
    .popup-icon {
        font-size: 50px;
        margin-bottom: 10px;
        animation: bounce 2s infinite;
    }
    
    .popup-title {
        font-family: var(--font-display);
        color: var(--primary-dark);
        margin-bottom: 8px;
    }
    
    .popup-story {
        color: #666;
        font-size: 13px;
        line-height: 1.5;
        margin-bottom: 12px;
        max-height: 100px;
        overflow-y: auto;
    }
    
    .popup-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-top: 1px solid #eee;
        padding-top: 10px;
    }
    
    .popup-date {
        font-size: 11px;
        color: #999;
    }
    
    .popup-btn {
        width: 35px;
        height: 35px;
        border: none;
        background: var(--accent);
        color: white;
        border-radius: 10px;
        cursor: pointer;
        transition: var(--transition);
    }
    
    .popup-btn:hover {
        background: var(--accent-light);
        transform: scale(1.1);
    }
`;

document.head.appendChild(style);

// Export fungsi ke global
window.focusMemory = focusMemory;
window.deleteMemory = deleteMemory;
window.editMemory = editMemory;