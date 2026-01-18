// Initialize data
let trains = JSON.parse(localStorage.getItem('trains')) || [];
let tickets = JSON.parse(localStorage.getItem('tickets')) || [];
let nextPNR = JSON.parse(localStorage.getItem('nextPNR')) || 10000001;

function saveData() {
    localStorage.setItem('trains', JSON.stringify(trains));
    localStorage.setItem('tickets', JSON.stringify(tickets));
    localStorage.setItem('nextPNR', JSON.stringify(nextPNR));
}

// Display all trains
function displayTrains() {
    const list = document.getElementById('trainList');
    if (trains.length === 0) {
        list.innerHTML = '<p class="note">No trains added yet.</p>';
        return;
    }
    
    list.innerHTML = trains.map(train => `
        <div class="train-item">
            <div>
                <strong>${train.trainNo} - ${train.name}</strong><br>
                ${train.source} → ${train.destination}<br>
                Seats: ${train.seats} | Fare: ₹${train.fare}
            </div>
            <button class="delete-btn" onclick="deleteTrain('${train.trainNo}')">Delete</button>
        </div>
    `).join('');
}

// Add or update train
function addTrain() {
    const trainNo = document.getElementById('trainNo').value.trim();
    const name = document.getElementById('trainName').value.trim();
    const source = document.getElementById('source').value.trim();
    const dest = document.getElementById('destination').value.trim();
    const seats = parseInt(document.getElementById('seats').value);
    const fare = parseInt(document.getElementById('fare').value);
    
    if (!trainNo || !name || !source || !dest || !seats || !fare) {
        alert('Please fill all fields!');
        return;
    }
    
    const existingIndex = trains.findIndex(t => t.trainNo === trainNo);
    
    if (existingIndex >= 0) {
        // Update existing train
        trains[existingIndex] = { trainNo, name, source, destination: dest, seats, fare };
    } else {
        // Add new train
        trains.push({ trainNo, name, source, destination: dest, seats, fare });
    }
    
    saveData();
    displayTrains();
    clearTrainForm();
    alert('Train saved successfully!');
}

function deleteTrain(trainNo) {
    if (confirm('Delete this train? This will also cancel all tickets for this train!')) {
        trains = trains.filter(t => t.trainNo !== trainNo);
        tickets = tickets.filter(t => t.trainNo !== trainNo);
        saveData();
        displayTrains();
        displayBookings();
        showStats();
    }
}

function clearTrainForm() {
    document.getElementById('trainNo').value = '';
    document.getElementById('trainName').value = '';
    document.getElementById('source').value = '';
    document.getElementById('destination').value = '';
    document.getElementById('seats').value = '';
    document.getElementById('fare').value = '';
}

// Display all bookings
function displayBookings() {
    const list = document.getElementById('bookingList');
    if (tickets.length === 0) {
        list.innerHTML = '<p class="note">No bookings yet.</p>';
        return;
    }
    
    list.innerHTML = tickets.map(ticket => `
        <div class="ticket-item">
            <div>
                <strong>PNR: ${ticket.pnr}</strong><br>
                Passenger: ${ticket.passengerName}<br>
                Train: ${ticket.trainNo} | Date: ${ticket.date}<br>
                Status: <span style="color:${ticket.status === 'Booked' ? 'green' : 'red'}">${ticket.status}</span>
            </div>
            <small>${ticket.bookedAt}</small>
        </div>
    `).join('');
}

// Show system statistics
function showStats() {
    const stats = document.getElementById('stats');
    const totalTrains = trains.length;
    const totalSeats = trains.reduce((sum, train) => sum + train.seats, 0);
    const totalBookings = tickets.length;
    const activeBookings = tickets.filter(t => t.status === 'Booked').length;
    const revenue = tickets
        .filter(t => t.status === 'Booked')
        .reduce((sum, t) => {
            const train = trains.find(tr => tr.trainNo === t.trainNo);
            return sum + (train ? train.fare : 0);
        }, 0);
    
    stats.innerHTML = `
        <p>Total Trains: ${totalTrains}</p>
        <p>Available Seats: ${totalSeats}</p>
        <p>Total Bookings: ${totalBookings}</p>
        <p>Active Bookings: ${activeBookings}</p>
        <p>Total Revenue: ₹${revenue}</p>
    `;
}

// Reset entire system
function resetSystem() {
    if (confirm('WARNING: This will delete ALL data! Are you sure?')) {
        localStorage.clear();
        trains = [];
        tickets = [];
        nextPNR = 10000001;
        displayTrains();
        displayBookings();
        showStats();
        alert('System reset complete!');
    }
}

// Initialize on page load
window.onload = function() {
    displayTrains();
    displayBookings();
    showStats();
};