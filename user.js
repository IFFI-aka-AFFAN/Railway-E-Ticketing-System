// Load data
let trains = JSON.parse(localStorage.getItem('trains')) || [];
let tickets = JSON.parse(localStorage.getItem('tickets')) || [];
let nextPNR = JSON.parse(localStorage.getItem('nextPNR')) || 10000001;
const userData = JSON.parse(localStorage.getItem('currentUser') || '{"username":"Guest"}');
const currentUser = userData.username || 'Guest';

function saveData() {
    localStorage.setItem('tickets', JSON.stringify(tickets));
    localStorage.setItem('nextPNR', JSON.stringify(nextPNR));
}

// Input sanitization
function sanitizeInput(input) {
    if (typeof input !== 'string') return '';
    
    // Remove HTML tags
    let sanitized = input.replace(/<[^>]*>/g, '');
    
    // Escape special characters
    const escapeMap = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#x27;',
        "/": '&#x2F;'
    };
    
    sanitized = sanitized.replace(/[&<>"'\/]/g, char => escapeMap[char] || char);
    return sanitized.substring(0, 255); // Length limitation
}

// Search trains
function searchTrains() {
    const query = document.getElementById('searchTrain').value.toLowerCase();
    const results = document.getElementById('trainResults');
    
    const filtered = trains.filter(train => 
        train.trainNo.toLowerCase().includes(query) ||
        train.name.toLowerCase().includes(query) ||
        train.source.toLowerCase().includes(query) ||
        train.destination.toLowerCase().includes(query)
    );
    
    if (filtered.length === 0) {
        results.innerHTML = '<p class="note">No trains found.</p>';
        return;
    }
    
    results.innerHTML = filtered.map(train => `
        <div class="train-item">
            <div>
                <strong>${train.trainNo} - ${train.name}</strong><br>
                ${train.source} → ${train.destination}<br>
                Available Seats: ${train.seats} | Fare: ₹${train.fare}
            </div>
            <button onclick="fillTrainNo('${train.trainNo}')">Select</button>
        </div>
    `).join('');
}

function fillTrainNo(trainNo) {
    document.getElementById('bookTrainNo').value = trainNo;
}

// ================ BOOK TICKET FUNCTION (FIXED) ================
function bookTicket() {
    const trainNo = document.getElementById('bookTrainNo').value.trim();
    const date = document.getElementById('travelDate').value;
    const resultDiv = document.getElementById('bookResult');
    
    if (!trainNo || !date) {
        resultDiv.innerHTML = '<p style="color:red">Please select train and date!</p>';
        return;
    }
    
    const train = trains.find(t => t.trainNo === trainNo);
    if (!train) {
        resultDiv.innerHTML = '<p style="color:red">Train not found!</p>';
        return;
    }
    
    if (train.seats <= 0) {
        resultDiv.innerHTML = '<p style="color:red">No seats available!</p>';
        return;
    }
    
    // Check if date is not in the past
    const today = new Date().toISOString().split('T')[0];
    if (date < today) {
        resultDiv.innerHTML = '<p style="color:red">Travel date cannot be in the past!</p>';
        return;
    }
    
    // Create ticket (but don't save yet - wait for payment)
    const pnr = nextPNR++;
    const ticket = {
        pnr: pnr.toString(),
        passengerName: sanitizeInput(currentUser),
        passengerFullName: userData.name || currentUser,
        trainNo: trainNo,
        trainName: train.name,
        source: train.source,
        destination: train.destination,
        date: date,
        status: 'Pending Payment',
        bookedAt: new Date().toLocaleString(),
        fare: train.fare,
        paymentStatus: 'Pending'
    };
    
    // Temporarily reserve seat (decrease by 1)
    train.seats--;
    localStorage.setItem('trains', JSON.stringify(trains));
    
    // Show ticket summary and proceed to payment
    resultDiv.innerHTML = `
        <div style="background:#e3f2fd; padding:20px; border-radius:10px; margin-top:15px;">
            <h3 style="color:#2c3e50; margin-bottom:15px;">📋 Ticket Summary</h3>
            <div style="background:white; padding:15px; border-radius:8px; margin-bottom:15px;">
                <p><strong>🔢 PNR Number:</strong> ${pnr}</p>
                <p><strong>🚂 Train:</strong> ${train.name} (${trainNo})</p>
                <p><strong>📍 Route:</strong> ${train.source} → ${train.destination}</p>
                <p><strong>📅 Travel Date:</strong> ${date}</p>
                <p><strong>👤 Passenger:</strong> ${userData.name || currentUser}</p>
                <p><strong>💰 Fare:</strong> <span style="font-size:18px; color:#e74c3c; font-weight:bold;">₹${train.fare}</span></p>
                <p><strong>📊 Status:</strong> <span style="color:#f39c12; font-weight:bold;">Pending Payment</span></p>
            </div>
            
            <div style="display:flex; gap:10px; margin-top:15px;">
                <button onclick="confirmAndPay(${JSON.stringify(ticket).replace(/"/g, '&quot;')})" 
                        style="background:#4CAF50; color:white; border:none; padding:12px 24px; border-radius:8px; cursor:pointer; flex:1; font-size:16px;">
                    💳 Proceed to Payment
                </button>
                <button onclick="cancelBooking('${trainNo}', ${train.seats})" 
                        style="background:#e74c3c; color:white; border:none; padding:12px 24px; border-radius:8px; cursor:pointer; flex:1; font-size:16px;">
                    ❌ Cancel Booking
                </button>
            </div>
        </div>
    `;
    
    // Store temporary booking
    window.tempBooking = { 
        ticket: ticket, 
        trainNo: trainNo, 
        originalSeats: train.seats + 1 // Store original seat count before decrement
    };
}

// ================ PAYMENT FUNCTIONS ================

// Confirm and proceed to payment
function confirmAndPay(ticket) {
    // First, make sure the seat is still reserved
    const train = trains.find(t => t.trainNo === ticket.trainNo);
    if (!train || train.seats < 0) {
        alert('Seat reservation expired! Please try again.');
        location.reload();
        return;
    }
    
    // Save ticket first (with pending status)
    tickets.push(ticket);
    localStorage.setItem('tickets', JSON.stringify(tickets));
    saveData();
    
    // Clear form
    document.getElementById('bookTrainNo').value = '';
    document.getElementById('travelDate').value = '';
    
    // Clear the booking result display
    document.getElementById('bookResult').innerHTML = '';
    
    // Show payment modal
    processPayment(ticket);
}

// Cancel booking before payment
function cancelBooking(trainNo, currentSeats) {
    // Restore seat (add 1 back)
    const train = trains.find(t => t.trainNo === trainNo);
    if (train) {
        train.seats = currentSeats + 1;
        localStorage.setItem('trains', JSON.stringify(trains));
    }
    
    // Clear result
    document.getElementById('bookResult').innerHTML = '';
    delete window.tempBooking;
    
    alert('Booking cancelled. Seat has been released.');
}

// Payment function
function processPayment(ticket) {
    const paymentMethods = [
        { id: 'credit', name: 'Credit Card', icon: '💳' },
        { id: 'debit', name: 'Debit Card', icon: '🏦' },
        { id: 'jazzcash', name: 'JazzCash', icon: '📱' },
        { id: 'easypaisa', name: 'EasyPaisa', icon: '📲' },
        { id: 'cod', name: 'Cash on Delivery', icon: '💰' }
    ];
    
    // Create payment modal
    const paymentModal = document.createElement('div');
    paymentModal.innerHTML = `
        <div style="position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.5); z-index:1000; display:flex; justify-content:center; align-items:center;">
            <div style="background:white; padding:30px; border-radius:15px; width:500px; max-width:90%; max-height:90vh; overflow-y:auto;">
                <h2 style="color:#2c3e50; margin-bottom:20px;">💳 Complete Payment</h2>
                
                <div style="background:#f8f9fa; padding:15px; border-radius:10px; margin:15px 0; border-left:4px solid #3498db;">
                    <p style="font-weight:bold; color:#2c3e50; margin-bottom:10px;">Ticket Details:</p>
                    <p><strong>PNR:</strong> ${ticket.pnr}</p>
                    <p><strong>Passenger:</strong> ${ticket.passengerFullName}</p>
                    <p><strong>Train:</strong> ${ticket.trainName}</p>
                    <p><strong>Amount:</strong> <span style="font-size:20px; color:#e74c3c; font-weight:bold;">₹${ticket.fare}</span></p>
                </div>
                
                <h3 style="color:#2c3e50; margin:20px 0 10px 0;">Select Payment Method:</h3>
                <div id="paymentMethods" style="display:grid; grid-template-columns:repeat(2,1fr); gap:10px; margin:15px 0;">
                    ${paymentMethods.map(method => `
                        <button onclick="selectPaymentMethod('${method.id}')" 
                                style="padding:15px; border:2px solid #ddd; border-radius:10px; background:white; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:5px; transition:all 0.3s;">
                            <span style="font-size:32px">${method.icon}</span>
                            <span style="font-size:14px; text-align:center;">${method.name}</span>
                        </button>
                    `).join('')}
                </div>
                
                <div id="paymentForm" style="display:none;">
                    <h3 id="selectedMethodTitle" style="color:#2c3e50; margin:20px 0 15px 0;"></h3>
                    
                    <div id="cardDetails" style="display:none;">
                        <input type="text" id="cardNumber" placeholder="Card Number (1234-5678-9012-3456)" 
                               style="width:100%; padding:12px; margin:8px 0; border:2px solid #ddd; border-radius:8px; font-size:15px;">
                        <div style="display:flex; gap:10px;">
                            <input type="text" id="expiryDate" placeholder="MM/YY" 
                                   style="flex:1; padding:12px; border:2px solid #ddd; border-radius:8px; font-size:15px;">
                            <input type="password" id="cvv" placeholder="CVV" maxlength="3"
                                   style="flex:1; padding:12px; border:2px solid #ddd; border-radius:8px; font-size:15px;">
                        </div>
                    </div>
                    
                    <div id="mobilePayment" style="display:none;">
                        <input type="text" id="mobileNumber" placeholder="03XX-XXXXXXX" 
                               style="width:100%; padding:12px; margin:8px 0; border:2px solid #ddd; border-radius:8px; font-size:15px;">
                    </div>
                    
                    <button onclick="submitPayment()" 
                            style="background:#4CAF50; color:white; border:none; padding:14px; border-radius:8px; width:100%; margin-top:20px; cursor:pointer; font-size:16px; font-weight:bold;">
                        Pay ₹${ticket.fare} Now
                    </button>
                </div>
                
                <button onclick="closePaymentModal()" 
                        style="background:#e74c3c; color:white; border:none; padding:12px 24px; border-radius:8px; margin-top:15px; cursor:pointer; width:100%; font-size:15px;">
                    Cancel Payment
                </button>
            </div>
        </div>
    `;
    
    document.body.appendChild(paymentModal);
    
    // Store ticket data for payment processing
    window.currentPaymentTicket = ticket;
    window.selectedPaymentMethod = null;
}

// Select payment method
function selectPaymentMethod(methodId) {
    window.selectedPaymentMethod = methodId;
    
    // Update UI
    document.getElementById('paymentMethods').style.display = 'none';
    document.getElementById('paymentForm').style.display = 'block';
    
    const methodNames = {
        'credit': 'Credit Card',
        'debit': 'Debit Card',
        'jazzcash': 'JazzCash',
        'easypaisa': 'EasyPaisa',
        'cod': 'Cash on Delivery'
    };
    
    document.getElementById('selectedMethodTitle').textContent = `Pay with ${methodNames[methodId]}`;
    
    // Show relevant form
    if (methodId === 'credit' || methodId === 'debit') {
        document.getElementById('cardDetails').style.display = 'block';
        document.getElementById('mobilePayment').style.display = 'none';
        
        // Focus on first input
        setTimeout(() => document.getElementById('cardNumber').focus(), 100);
    } else if (methodId === 'jazzcash' || methodId === 'easypaisa') {
        document.getElementById('cardDetails').style.display = 'none';
        document.getElementById('mobilePayment').style.display = 'block';
        
        // Focus on mobile input
        setTimeout(() => document.getElementById('mobileNumber').focus(), 100);
    } else {
        document.getElementById('cardDetails').style.display = 'none';
        document.getElementById('mobilePayment').style.display = 'none';
    }
}

// Submit payment
function submitPayment() {
    const ticket = window.currentPaymentTicket;
    let isValid = true;
    let errorMessage = '';
    
    // Validate based on payment method
    if (window.selectedPaymentMethod === 'credit' || window.selectedPaymentMethod === 'debit') {
        const cardNumber = document.getElementById('cardNumber').value.replace(/\s/g, '').replace(/-/g, '');
        const expiryDate = document.getElementById('expiryDate').value;
        const cvv = document.getElementById('cvv').value;
        
        if (!cardNumber || !expiryDate || !cvv) {
            isValid = false;
            errorMessage = 'Please fill all card details!';
        } else if (!/^\d{16}$/.test(cardNumber)) {
            isValid = false;
            errorMessage = 'Please enter valid 16-digit card number!';
        } else if (!/^\d{2}\/\d{2}$/.test(expiryDate)) {
            isValid = false;
            errorMessage = 'Please enter expiry date in MM/YY format!';
        } else if (!/^\d{3}$/.test(cvv)) {
            isValid = false;
            errorMessage = 'Please enter valid 3-digit CVV!';
        }
    } else if (window.selectedPaymentMethod === 'jazzcash' || window.selectedPaymentMethod === 'easypaisa') {
        const mobileNumber = document.getElementById('mobileNumber').value.replace(/\s/g, '').replace(/-/g, '');
        if (!mobileNumber) {
            isValid = false;
            errorMessage = 'Please enter mobile number!';
        } else if (!/^03\d{9}$/.test(mobileNumber)) {
            isValid = false;
            errorMessage = 'Please enter valid 11-digit mobile number (03XXXXXXXXX)!';
        }
    }
    
    if (!isValid) {
        alert(errorMessage);
        return;
    }
    
    // Show processing animation
    document.getElementById('paymentForm').innerHTML = `
        <div style="text-align:center; padding:30px;">
            <div style="font-size:48px; margin:20px; color:#3498db;">⏳</div>
            <h3 style="color:#2c3e50;">Processing Payment...</h3>
            <p style="color:#666;">Please wait while we process your payment of ₹${ticket.fare}</p>
            <div style="margin-top:20px; height:4px; background:#f0f0f0; border-radius:2px;">
                <div id="progressBar" style="height:100%; background:#3498db; width:0%; border-radius:2px; transition:width 2s;"></div>
            </div>
        </div>
    `;
    
    // Animate progress bar
    setTimeout(() => {
        document.getElementById('progressBar').style.width = '100%';
    }, 100);
    
    // Simulate API call delay
    setTimeout(() => {
        // Create payment record
        const paymentId = 'PAY' + Date.now() + Math.random().toString(36).substr(2, 6).toUpperCase();
        const payment = {
            paymentId: paymentId,
            ticketId: ticket.pnr,
            amount: ticket.fare,
            method: window.selectedPaymentMethod,
            status: 'Completed',
            paidAt: new Date().toLocaleString(),
            transactionId: 'TXN' + Date.now()
        };
        
        // Save payment to localStorage
        let payments = JSON.parse(localStorage.getItem('payments') || '[]');
        payments.push(payment);
        localStorage.setItem('payments', JSON.stringify(payments));
        
        // Update ticket status
        const ticketIndex = tickets.findIndex(t => t.pnr === ticket.pnr);
        if (ticketIndex !== -1) {
            tickets[ticketIndex].status = 'Confirmed';
            tickets[ticketIndex].paymentStatus = 'Paid';
            tickets[ticketIndex].paymentId = paymentId;
            localStorage.setItem('tickets', JSON.stringify(tickets));
        }
        
        // Show success message
        document.getElementById('paymentForm').innerHTML = `
            <div style="text-align:center; padding:20px;">
                <div style="font-size:48px; color:#4CAF50; margin:20px;">✅</div>
                <h3 style="color:#2c3e50;">Payment Successful!</h3>
                
                <div style="background:#d4edda; padding:15px; border-radius:10px; margin:20px 0; text-align:left;">
                    <p><strong>Amount Paid:</strong> ₹${ticket.fare}</p>
                    <p><strong>Transaction ID:</strong> ${payment.transactionId}</p>
                    <p><strong>Payment ID:</strong> ${paymentId}</p>
                    <p><strong>Status:</strong> <span style="color:#155724; font-weight:bold;">${payment.status}</span></p>
                    <p><strong>Date:</strong> ${payment.paidAt}</p>
                </div>
                
                <p style="color:#666; margin-bottom:20px;">Your ticket has been confirmed. You can view it in "My Tickets" section.</p>
                
                <button onclick="closePaymentModalAndRefresh()" 
                        style="background:#3498db; color:white; border:none; padding:12px 24px; border-radius:8px; cursor:pointer; font-size:16px; margin:10px;">
                    View My Tickets
                </button>
                <button onclick="closePaymentModal()" 
                        style="background:#95a5a6; color:white; border:none; padding:12px 24px; border-radius:8px; cursor:pointer; font-size:16px; margin:10px;">
                    Close
                </button>
            </div>
        `;
    }, 2000);
}

// Close payment modal
function closePaymentModal() {
    const modal = document.querySelector('div[style*="position:fixed; top:0; left:0; width:100%"]');
    if (modal) {
        modal.remove();
    }
}

// Close modal and refresh
function closePaymentModalAndRefresh() {
    closePaymentModal();
    showMyTickets(); // Refresh ticket list
}

// ================ EXISTING FUNCTIONS (KEEP THESE) ================

// Show user's tickets
function showMyTickets() {
    const myTickets = tickets.filter(t => t.passengerName === currentUser);
    const div = document.getElementById('myTickets');
    
    if (myTickets.length === 0) {
        div.innerHTML = '<p class="note">You have no tickets yet.</p>';
        return;
    }
    
    div.innerHTML = myTickets.map(ticket => {
        const train = trains.find(t => t.trainNo === ticket.trainNo);
        const statusColor = ticket.status === 'Confirmed' ? 'green' : 
                           ticket.status === 'Pending Payment' ? 'orange' : 'red';
        const paymentBadge = ticket.paymentStatus === 'Paid' ? 
            '<span style="background:#28a745; color:white; padding:2px 8px; border-radius:10px; font-size:12px; margin-left:5px;">Paid</span>' : 
            '<span style="background:#ffc107; color:black; padding:2px 8px; border-radius:10px; font-size:12px; margin-left:5px;">Pending</span>';
        
        return `
            <div class="ticket-item">
                <div>
                    <strong>PNR: ${ticket.pnr}</strong> ${paymentBadge}<br>
                    <strong>Train:</strong> ${ticket.trainName || train?.name || ticket.trainNo} (${ticket.trainNo})<br>
                    <strong>Route:</strong> ${ticket.source || train?.source || 'N/A'} → ${ticket.destination || train?.destination || 'N/A'}<br>
                    <strong>Date:</strong> ${ticket.date} | 
                    <strong>Status:</strong> <span style="color:${statusColor}; font-weight:bold;">${ticket.status}</span><br>
                    <strong>Fare:</strong> ₹${ticket.fare}
                </div>
                <div style="text-align:right;">
                    <small>Booked: ${ticket.bookedAt}</small>
                    ${ticket.status === 'Pending Payment' ? 
                        `<br><button onclick="processPayment(${JSON.stringify(ticket).replace(/"/g, '&quot;')})" 
                                style="background:#3498db; color:white; border:none; padding:5px 10px; border-radius:5px; font-size:12px; margin-top:5px;">
                            Complete Payment
                        </button>` : 
                        ''}
                    ${ticket.status === 'Confirmed' ? 
                        `<br><button onclick="cancelSpecificTicket('${ticket.pnr}')" 
                                style="background:#e74c3c; color:white; border:none; padding:5px 10px; border-radius:5px; font-size:12px; margin-top:5px;">
                            Cancel Ticket
                        </button>` : 
                        ''}
                </div>
            </div>
        `;
    }).join('');
}

// Search ticket by PNR
function searchTicket() {
    const pnr = document.getElementById('searchPNR').value.trim();
    const div = document.getElementById('myTickets');
    
    if (!pnr) {
        showMyTickets();
        return;
    }
    
    const ticket = tickets.find(t => t.pnr === pnr && t.passengerName === currentUser);
    
    if (!ticket) {
        div.innerHTML = '<p class="note">Ticket not found.</p>';
        return;
    }
    
    const train = trains.find(t => t.trainNo === ticket.trainNo);
    const statusColor = ticket.status === 'Confirmed' ? 'green' : 
                       ticket.status === 'Pending Payment' ? 'orange' : 'red';
    
    div.innerHTML = `
        <div class="ticket-item" style="background:#e3f2fd;">
            <div>
                <strong>PNR: ${ticket.pnr}</strong><br>
                <strong>Train:</strong> ${train ? train.name : ticket.trainNo} (${ticket.trainNo})<br>
                <strong>From:</strong> ${train ? train.source : 'N/A'} <strong>To:</strong> ${train ? train.destination : 'N/A'}<br>
                <strong>Date:</strong> ${ticket.date}<br>
                <strong>Status:</strong> <span style="color:${statusColor}; font-weight:bold;">${ticket.status}</span><br>
                <strong>Payment:</strong> ${ticket.paymentStatus || 'Not Paid'}<br>
                <strong>Fare:</strong> ₹${ticket.fare}
            </div>
            <div>
                <small>Booked: ${ticket.bookedAt}</small>
                ${ticket.status === 'Pending Payment' ? 
                    `<br><button onclick="processPayment(${JSON.stringify(ticket).replace(/"/g, '&quot;')})" 
                            style="background:#3498db; color:white; border:none; padding:5px 10px; border-radius:5px; font-size:12px; margin-top:5px;">
                        Complete Payment
                    </button>` : 
                    ''}
            </div>
        </div>
    `;
}

// Cancel specific ticket (from ticket list)
function cancelSpecificTicket(pnr) {
    if (confirm('Are you sure you want to cancel this ticket? A refund will be processed.')) {
        const ticketIndex = tickets.findIndex(t => t.pnr === pnr && t.passengerName === currentUser);
        
        if (ticketIndex === -1) {
            alert('Ticket not found!');
            return;
        }
        
        // Update ticket status
        tickets[ticketIndex].status = 'Cancelled';
        tickets[ticketIndex].paymentStatus = 'Refunded';
        
        // Increase seat count
        const train = trains.find(t => t.trainNo === tickets[ticketIndex].trainNo);
        if (train) {
            train.seats++;
            localStorage.setItem('trains', JSON.stringify(trains));
        }
        
        // Save changes
        localStorage.setItem('tickets', JSON.stringify(tickets));
        
        // Refresh display
        showMyTickets();
        searchTicket();
        
        alert('✅ Ticket cancelled successfully! Refund has been processed.');
    }
}

// Cancel ticket from cancel section
function cancelTicket() {
    const pnr = document.getElementById('cancelPNR').value.trim();
    const resultDiv = document.getElementById('cancelResult');
    
    if (!pnr) {
        resultDiv.innerHTML = '<p style="color:red">Please enter PNR!</p>';
        return;
    }
    
    const ticketIndex = tickets.findIndex(t => t.pnr === pnr && t.passengerName === currentUser);
    
    if (ticketIndex === -1) {
        resultDiv.innerHTML = '<p style="color:red">Ticket not found!</p>';
        return;
    }
    
    if (tickets[ticketIndex].status === 'Cancelled') {
        resultDiv.innerHTML = '<p style="color:orange">Ticket already cancelled!</p>';
        return;
    }
    
    if (confirm('Cancel this ticket? Fare will be refunded.')) {
        tickets[ticketIndex].status = 'Cancelled';
        tickets[ticketIndex].paymentStatus = 'Refunded';
        
        // Increase seat count
        const train = trains.find(t => t.trainNo === tickets[ticketIndex].trainNo);
        if (train) {
            train.seats++;
            localStorage.setItem('trains', JSON.stringify(trains));
        }
        
        localStorage.setItem('tickets', JSON.stringify(tickets));
        
        resultDiv.innerHTML = '<p style="color:green">✅ Ticket cancelled successfully! Refund processed.</p>';
        document.getElementById('cancelPNR').value = '';
        
        // Update displays
        showMyTickets();
        searchTicket();
    }
}

// Initialize
window.onload = function() {
    // Set today's date as min for date picker
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('travelDate').min = today;
    
    // Load initial data
    showMyTickets();
    
    // Initialize tickets array if not exists
    if (!localStorage.getItem('tickets')) {
        localStorage.setItem('tickets', JSON.stringify([]));
    }
    
    // Initialize payments array if not exists
    if (!localStorage.getItem('payments')) {
        localStorage.setItem('payments', JSON.stringify([]));
    }
};