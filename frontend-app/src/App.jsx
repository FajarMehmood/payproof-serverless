
import { useState, useEffect } from 'react'
import './App.css'

function App() {
  const [payments, setPayments] = useState([])
  const [sender, setSender] = useState('')
  const [amount, setAmount] = useState('')
  const [transactionId, setTransactionId] = useState('')
  const [loading, setLoading] = useState(true)

  async function fetchPayments() {
    try {
      setLoading(true)

      const response = await fetch('/api/payment-history')

      if (!response.ok) {
        throw new Error('Unable to fetch payment history')
      }

      const data = await response.json()

      // Prefer processed records over their original pending copies.
      const uniquePayments = new Map()

      data.forEach(receipt => {
        uniquePayments.set(receipt.receipt_id, {
          id: receipt.receipt_id,
          transactionId: receipt.transaction_id,
          sender: receipt.sender_name || 'Unknown',
          amount: Number(receipt.amount),
          status: receipt.status.charAt(0).toUpperCase() + receipt.status.slice(1),
          date: receipt.received_at
            ? new Date(receipt.received_at).toLocaleDateString()
            : ''
        })
      })

      setPayments(
        [...uniquePayments.values()].sort(
          (a, b) => new Date(b.date) - new Date(a.date)
        )
      )

    } catch (error) {
      console.error(error)
      alert('Unable to load payment history.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPayments()
  }, [])

  const total = payments.length
  const pending = payments.filter(p => p.status === 'Pending').length
  const approved = payments.filter(p => p.status === 'Approved').length
  const rejected = payments.filter(p => p.status === 'Rejected').length

  async function updateStatus(id, status) {
    try {
      const response = await fetch('/api/process-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          receipt_id: id,
          decision: status.toLowerCase()
        })
      })

      if (!response.ok) {
        throw new Error('Payment processing failed')
      }

      const data = await response.json()

      alert(`Payment ${data.status} successfully!`)
      await fetchPayments()

    } catch (error) {
      alert('Unable to process payment. Please try again.')
      console.error(error)
    }
  }

  async function addPayment(e) {
    e.preventDefault()

    if (!sender || !amount || !transactionId) return

    try {
      const response = await fetch('/api/receive-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          transaction_id: transactionId,
          amount: Number(amount),
          sender_name: sender
        })
      })

      if (!response.ok) {
        throw new Error('Payment submission failed')
      }

      await response.json()

      setSender('')
      setAmount('')
      setTransactionId('')

      alert('Payment submitted successfully!')
      await fetchPayments()

    } catch (error) {
      alert('Payment submission failed. Please try again.')
      console.error(error)
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <h2 className="brand">Pay<span>Proof</span></h2>
        <p className="side-label">MAIN MENU</p>
        <a className="nav active">▦ Dashboard</a>
        <a className="nav">▤ Payments</a>
        <a className="nav">◷ Transactions</a>
        <a className="nav">⚙ Settings</a>
        <div className="sidebar-bottom">Serverless Payment System</div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <p className="eyebrow">PAYMENT MANAGEMENT</p>
            <h1>Dashboard</h1>
          </div>
          <div className="admin">● Admin Panel</div>
        </header>

        <section className="welcome">
          <div>
            <h2>Welcome to PayProof</h2>
            <p>Monitor and manage your payment verification activities.</p>
          </div>
          <span className="live">● System Dashboard</span>
        </section>

        <section className="stats">
          <div className="stat-card">
            <p>Total Payments</p>
            <h2>{total}</h2>
            <span>All transactions</span>
          </div>
          <div className="stat-card">
            <p>Pending</p>
            <h2>{pending}</h2>
            <span>Awaiting verification</span>
          </div>
          <div className="stat-card">
            <p>Approved</p>
            <h2>{approved}</h2>
            <span>Successfully verified</span>
          </div>
          <div className="stat-card">
            <p>Rejected</p>
            <h2>{rejected}</h2>
            <span>Not approved</span>
          </div>
        </section>

        <section className="content-grid">
          <div className="panel">
            <div className="panel-heading">
              <div>
                <h2>Recent Transactions</h2>
                <p>Review and verify payment receipts.</p>
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Transaction ID</th>
                    <th>Sender</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="5">Loading payments...</td>
                    </tr>
                  ) : payments.length === 0 ? (
                    <tr>
                      <td colSpan="5">No payments found.</td>
                    </tr>
                  ) : (
                    payments.map(payment => (
                      <tr key={payment.id}>
                        <td>{payment.transactionId}</td>
                        <td>{payment.sender}</td>
                        <td>Rs. {payment.amount.toLocaleString()}</td>
                        <td>
                          <span className={`status ${payment.status.toLowerCase()}`}>
                            {payment.status}
                          </span>
                        </td>
                        <td>
                          {payment.status === 'Pending' ? (
                            <div className="actions">
                              <button
                                className="approve"
                                onClick={() => updateStatus(payment.id, 'Approved')}
                              >
                                Approve
                              </button>
                              <button
                                className="reject"
                                onClick={() => updateStatus(payment.id, 'Rejected')}
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="completed">Processed</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel form-panel">
            <h2>Submit Payment</h2>
            <p>Add a new payment receipt for verification.</p>

            <form onSubmit={addPayment}>
              <label>Sender Name</label>
              <input
                value={sender}
                onChange={e => setSender(e.target.value)}
                placeholder="Enter sender name"
                required
              />

              <label>Transaction ID</label>
              <input
                value={transactionId}
                onChange={e => setTransactionId(e.target.value)}
                placeholder="e.g. TXN-1005"
                required
              />

              <label>Amount (PKR)</label>
              <input
                type="number"
                min="1"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="Enter amount"
                required
              />

              <button className="submit-btn" type="submit">
                Submit Payment
              </button>
            </form>
          </div>
        </section>

        <footer>
          PayProof © 2026 · Event-Driven Serverless Payment Verification System
        </footer>
      </main>
    </div>
  )
}

export default App
