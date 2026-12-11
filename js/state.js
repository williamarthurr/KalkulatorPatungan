        // State Aplikasi (Fixed: Bagi Rata per Orang & Tanpa Pembulatan)
        let state = {
            discount: 24840,
            fees: 7500,
            people: [
                { id: 1, name: 'Nando', price: 21000 },
                { id: 2, name: 'Alvian', price: 21000 },
                { id: 3, name: 'Dinar', price: 27000 }
            ]
        };

        let nextId = 4;
        let lastCalculatedResults = [];

        // ===== Auth & data per pengguna (localStorage, tanpa server) =====
        const USERS_KEY = 'kp_users_v1';
        const SESSION_KEY = 'kp_session_v1';
        let currentUser = null;
        let guestMode = false;
        let authMode = 'login';
        let transactions = [];
        let activeTxId = null;
