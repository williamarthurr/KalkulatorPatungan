        // Jalankan saat halaman dimuat
        window.addEventListener('DOMContentLoaded', () => {
            initAuth();
            initListeners();
            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
        });
    
