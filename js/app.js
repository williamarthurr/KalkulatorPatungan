        // Jalankan saat halaman dimuat
        window.addEventListener('DOMContentLoaded', () => {
            initAuth();
            initListeners();
            syncGlobalInputs();
            renderPeopleList();
            calculateAndRender();
            // Pill sidebar/auth mengikuti tombol aktif setelah layout final & saat resize
            snapNavPills();
            window.addEventListener('resize', snapNavPills);
            window.addEventListener('load', snapNavPills);
        });
    
