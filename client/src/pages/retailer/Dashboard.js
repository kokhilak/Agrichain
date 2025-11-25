import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout, Card, Row, Col, Statistic, Table, Space, Button, Modal, Form, Input, Upload, Rate, Tag, message, List, Descriptions } from 'antd';
import { showLogoutConfirm } from '../../services/ui';
import { ShopOutlined, InboxOutlined, SyncOutlined, QrcodeOutlined, CameraOutlined, CheckCircleOutlined, CloseCircleOutlined, StarOutlined, LogoutOutlined, BellOutlined, UserOutlined, MessageOutlined, ClockCircleOutlined } from '@ant-design/icons';
import bgImage from '../../assets/retailer_dashboard.jpg';
import * as payments from '../../services/paymentService';

const { Content } = Layout;
const { TextArea } = Input;

const RetailerDashboard = () => {
  // State declarations
const [inventoryData, setInventoryData] = useState([]);
const [isQualityCheckModal, setIsQualityCheckModal] = useState(false);
const [isQRModal, setIsQRModal] = useState(false);
const [isFeedbackModal, setIsFeedbackModal] = useState(false);
const [selectedProduct, setSelectedProduct] = useState(null);
const [totalProducts, setTotalProducts] = useState(0);
const [inStock, setInStock] = useState(0);
const [incoming, setIncoming] = useState(0);
const [availableBatches, setAvailableBatches] = useState([]);
const [username, setUsername] = useState('');
const [form] = Form.useForm();
const [notifications, setNotifications] = useState([]);
const [isProfileVisible, setIsProfileVisible] = useState(false);
const [isFeedbackVisible, setIsFeedbackVisible] = useState(false);
const [userDetails, setUserDetails] = useState({});
// Payment UI state
const [isPaymentModalVisible, setIsPaymentModalVisible] = useState(false);
const [orderDetails, setOrderDetails] = useState(null);
const [payingBatchId, setPayingBatchId] = useState(null);
const [isVerifying, setIsVerifying] = useState(false);
// New state for payment details modal
const [isPaymentDetailsModalVisible, setIsPaymentDetailsModalVisible] = useState(false);
const [paymentDetails, setPaymentDetails] = useState(null);
const [loadingPaymentDetails, setLoadingPaymentDetails] = useState(false);

// Router navigation
const navigate = useNavigate();


// Fetch batches assigned to this retailer
const fetchBatches = async () => {
  try {
    const token = localStorage.getItem('token');
    const response = await fetch('http://localhost:5000/api/batches/retailer', {
      headers: { Authorization: `Bearer ${token}` }
     });
    if (!response.ok) throw new Error('Failed to fetch batches');
    const data = await response.json();
    const formattedData = data.map((batch, index) => ({
      key: index.toString(),
      productId: batch._id,
      name: batch.cropType,
      quantity: batch.quantityKg,
      supplier: batch.farmerId?.name || 'Unknown',
      status: batch.status === 'retailer_assigned' ? 'Pending Inspection' : batch.status,
      expectedDelivery: batch.harvestDate.toString().split('T')[0],
      isPaid: !!batch.paidAt
    }));
    setInventoryData(formattedData);
    setTotalProducts(data.length);
    setInStock(data.filter(b => ['delivered', 'Accepted', 'retailer_assigned'].includes(b.status)).length);
    setIncoming(data.filter(b => b.status === 'in_transit' || b.status === 'assigned').length);
  } catch (err) {
    message.error('Failed to load batches');
  }
};

// Fetch batches awaiting retailer acceptance
const fetchAvailable = async () => {
  try {
    const token = localStorage.getItem('token');
    const res = await fetch('http://localhost:5000/api/batches/available/retailer', {
      headers: { Authorization: `Bearer ${token}` }
     });
    if (!res.ok) throw new Error('Failed to fetch available batches');
    const data = await res.json();
    const formatted = data.map((batch, idx) => ({
      key: idx.toString(),
      batchId: batch._id,
      cropType: batch.cropType,
      quantity: batch.quantityKg,
      farmer: batch.farmerId?.name || 'Unknown',
      expectedDelivery: batch.harvestDate.toString().split('T')[0]
    }));
    // after mapping available batches
    setAvailableBatches(formatted);
    // update incoming deliveries card
    setIncoming(formatted.length);
  } catch {
    message.error('Failed to load available batches');
  }
};

// New function to fetch notifications
const fetchNotifications = async () => {
  try {
    const token = localStorage.getItem('token');
    const response = await fetch('http://localhost:5000/api/notifications', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('Failed to fetch notifications');
    const data = await response.json();
    const currentUser = JSON.parse(localStorage.getItem('user'));
    const myId = currentUser?._id;
    // Hide retailer offer notifications if the batch has already been assigned to another retailer
    const filtered = data.filter(n => {
      if (n.type === 'retailer_batch_offer') {
        const assignedTo = n.batchId?.retailerId;
        const assignedId = typeof assignedTo === 'object' ? assignedTo?._id : assignedTo;
        return !assignedId || assignedId === myId;
      }
      return true;
    });
    setNotifications(filtered.map((notif, index) => ({
      ...notif,
      key: index.toString()
    })));
  } catch (err) {
    message.error('Failed to load notifications');
  }
};

useEffect(() => {
  const user = JSON.parse(localStorage.getItem('user'));
  setUsername(user?.name || 'Retailer');
  setUserDetails(user);
  fetchBatches();
  fetchNotifications();
}, []);

useEffect(() => {
  const storedUser = localStorage.getItem('user');
  if (storedUser) {
    try {
      const parsed = JSON.parse(storedUser);
      if (parsed.name) setUsername(parsed.name);
    } catch {
      /* ignore JSON errors */
    }
  }
  const token = localStorage.getItem('token');
  if (token && !username) {
    try {
      const payload = JSON.parse(window.atob(token.split('.')[1]));
      if (payload.name || payload.email) setUsername(payload.name || payload.email);
    } catch {/* ignore */}
  }
}, [username]);

// Subscribe to server-sent events for instant notification updates
useEffect(() => {
  const token = localStorage.getItem('token');
  if (!token) return;
  const es = new EventSource(`http://localhost:5000/api/notifications/stream?token=${token}`);
  const onAccepted = (e) => {
    try {
      const payload = JSON.parse(e.data);
      const acceptedBatchId = payload.batchId;
      setNotifications(prev => prev.filter(n => {
        const id = typeof n.batchId === 'object' ? (n.batchId?._id || n.batchId?.id) : n.batchId;
        return String(id) !== String(acceptedBatchId);
      }));
    } catch {/* ignore parse errors */}
  };
  es.addEventListener('batch_accepted', onAccepted);
  es.addEventListener('ping', () => {});
  es.onerror = () => {
    // Close on error; polling remains as fallback
    try { es.close(); } catch (_) {}
  };
  return () => {
    es.removeEventListener('batch_accepted', onAccepted);
    try { es.close(); } catch (_) {}
  };
}, []);

  // Handler functions
  const handleQualityCheck = async (values) => {
    const { decision } = values;
    if (!decision) {
      message.error('Please choose Accept or Reject');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/batches/${selectedProduct.productId}/quality-check`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ decision })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update quality status');
      }
      message.success(`Batch ${decision}`);
      setIsQualityCheckModal(false);
      form.resetFields();
      // refresh data so the change persists after reload
      await fetchBatches();
    } catch {
      message.error('Batch not yet Delivered by Transporter');
    }
  };

  const handleFeedback = (values) => {
    console.log('Feedback:', values);
    setIsFeedbackModal(false);
  };

  const handleQRScan = () => {
    setIsQRModal(true);
  };

  // Confirm and perform logout
  const handleLogout = () => {
    showLogoutConfirm(() => {
      localStorage.clear();
      message.success('Logged out successfully');
      window.location.href = '/login';
    });
  };

  const acceptBatch = async (id) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/batches/${id}/retailer-accept`, {
        method: 'POST',
        headers: { 
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
        }
       });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || 'Failed to accept batch');
      }
      message.success('Batch accepted successfully');
      // refresh lists
      setAvailableBatches(prev => prev.filter(b => b.batchId !== id));
      await fetchBatches();
      await fetchNotifications();
    } catch (err) {
      message.error(err.message || 'Batch accept failed');
    }
  };

  const startPayment = async (batchId) => {
    try {
      setPayingBatchId(batchId);
      const order = await payments.createOrder(batchId);
      setOrderDetails(order);
      setIsPaymentModalVisible(true);
    } catch (err) {
      message.error(err.message || 'Failed to create payment order');
    }
  };

  const confirmMockPayment = async () => {
    if (!orderDetails) return;
    try {
      setIsVerifying(true);
      const mockPaymentId = 'mock_' + Date.now();
      await payments.verifyPayment({ orderId: orderDetails.orderId, paymentId: mockPaymentId, signature: '' });
      message.success('Payment completed');
      setIsPaymentModalVisible(false);
      setOrderDetails(null);
      setPayingBatchId(null);
      await fetchBatches();
      await fetchNotifications();
      // Redirect to retailer dashboard after payment
      navigate('/retailer');
    } catch (err) {
      message.error(err.message || 'Payment verification failed');
    } finally {
      setIsVerifying(false);
    }
  };
  
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const proceedRazorpayPayment = async () => {
    if (!orderDetails || orderDetails.gateway !== 'razorpay') return;
    const loaded = await loadRazorpayScript();
    if (!loaded) {
      message.error('Failed to load Razorpay SDK');
      return;
    }

    const options = {
      key: orderDetails.keyId,
      amount: orderDetails.amount,
      currency: orderDetails.currency,
      name: 'Agrichain Retailer',
      description: `Payment for batch ${payingBatchId}`,
      order_id: orderDetails.orderId,
      prefill: {
        name: userDetails?.name || 'Retailer',
        email: userDetails?.email || '',
        contact: userDetails?.phone || ''
      },
      theme: { color: '#3399cc' },
      handler: async function (response) {
        try {
          setIsVerifying(true);
          await payments.verifyPayment({
            orderId: response.razorpay_order_id,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature
          });
          message.success('Payment completed');
          setIsPaymentModalVisible(false);
          setOrderDetails(null);
          setPayingBatchId(null);
          await fetchBatches();
          await fetchNotifications();
          // Redirect to retailer dashboard after payment
          navigate('/retailer');
        } catch (err) {
          message.error(err.message || 'Payment verification failed');
        } finally {
          setIsVerifying(false);
        }
      }
    };

    const rzp = new window.Razorpay(options);
    // Show failure reason to user when payment fails
    rzp.on('payment.failed', function (response) {
      const reason = response?.error?.description || response?.error?.reason || 'Payment failed';
      message.error(reason);
    });
    rzp.open();
  };

  const fetchPaymentDetails = async (batchId) => {
    try {
      setLoadingPaymentDetails(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/payments/batch/${batchId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to fetch payment details');
      const data = await response.json();
      setPaymentDetails(data);
      setIsPaymentDetailsModalVisible(true);
    } catch (err) {
      message.error(err.message || 'Failed to load payment details');
    } finally {
      setLoadingPaymentDetails(false);
    }
  };

  const printPaymentDetails = () => {
    if (!paymentDetails) {
      message.warning('No payment details to print');
      return;
    }
    const amountRupees = paymentDetails.amount ? (paymentDetails.amount / 100).toFixed(2) : '0.00';
    const paidDate = paymentDetails.paidAt ? new Date(paymentDetails.paidAt).toLocaleString() : 'N/A';
    const html = `
      <div>
        <h1 style="margin:0 0 16px 0; font-size:20px;">Payment Details</h1>
        <table style="width:100%; border-collapse:collapse;">
          <tbody>
            <tr><td style="border:1px solid #ccc; padding:8px; font-weight:bold; width:35%">Payment ID</td><td style="border:1px solid #ccc; padding:8px">${paymentDetails.paymentId || 'N/A'}</td></tr>
            <tr><td style="border:1px solid #ccc; padding:8px; font-weight:bold">Order ID</td><td style="border:1px solid #ccc; padding:8px">${paymentDetails.orderId || 'N/A'}</td></tr>
            <tr><td style="border:1px solid #ccc; padding:8px; font-weight:bold">Amount</td><td style="border:1px solid #ccc; padding:8px">₹${amountRupees} ${paymentDetails.currency || 'INR'}</td></tr>
            <tr><td style="border:1px solid #ccc; padding:8px; font-weight:bold">Status</td><td style="border:1px solid #ccc; padding:8px">${paymentDetails.status || 'Unknown'}</td></tr>
            <tr><td style="border:1px solid #ccc; padding:8px; font-weight:bold">Gateway</td><td style="border:1px solid #ccc; padding:8px">${paymentDetails.gateway || 'N/A'}</td></tr>
            <tr><td style="border:1px solid #ccc; padding:8px; font-weight:bold">Farmer Name</td><td style="border:1px solid #ccc; padding:8px">${paymentDetails.batch?.farmerName || 'Unknown'}</td></tr>
            <tr><td style="border:1px solid #ccc; padding:8px; font-weight:bold">Crop Type</td><td style="border:1px solid #ccc; padding:8px">${paymentDetails.batch?.cropType || 'Unknown'}</td></tr>
            <tr><td style="border:1px solid #ccc; padding:8px; font-weight:bold">Quantity</td><td style="border:1px solid #ccc; padding:8px">${paymentDetails.batch?.quantity || 0} kg</td></tr>
            <tr><td style="border:1px solid #ccc; padding:8px; font-weight:bold">Price per kg</td><td style="border:1px solid #ccc; padding:8px">₹${paymentDetails.batch?.pricePerKg || '0.00'}</td></tr>
            <tr><td style="border:1px solid #ccc; padding:8px; font-weight:bold">Payment Date</td><td style="border:1px solid #ccc; padding:8px">${paidDate}</td></tr>
          </tbody>
        </table>
        <div style="margin-top:12px; font-size:12px; color:#555">Printed from Agrichain Retailer Dashboard</div>
      </div>`;

    const style = `
      <style>
        @page { margin: 20mm; }
        body { font-family: Arial, sans-serif; color: #000; }
      </style>`;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`<!doctype html><html><head><title>Payment Details</title>${style}</head><body>${html}</body></html>`);
    printWindow.document.close();
    printWindow.focus();
    // Delay printing slightly to ensure assets render
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 250);
  };
  const availableColumns = [
    { title: 'Batch ID', dataIndex: 'batchId', key: 'batchId' },
    { title: 'Crop', dataIndex: 'cropType', key: 'cropType' },
    { title: 'Quantity (Kg)', dataIndex: 'quantity', key: 'quantity' },
    { title: 'Farmer', dataIndex: 'farmer', key: 'farmer' },
    { title: 'Expected Delivery', dataIndex: 'expectedDelivery', key: 'expectedDelivery' },
    {
      title: 'Action',
      key: 'action',
      render: (_, record) => (
        <Button type="primary" size="small" onClick={() => acceptBatch(record.batchId)}>Accept</Button>
      )
    }
  ];

  const columns = [
    { title: 'Product ID', dataIndex: 'productId', key: 'productId', onHeaderCell: () => ({ style: { backgroundColor: 'transparent', color: 'white' } }), onCell: () => ({ style: { backgroundColor: 'transparent' } }) },
    { title: 'Name', dataIndex: 'name', key: 'name', onHeaderCell: () => ({ style: { backgroundColor: 'transparent', color: 'white' } }), onCell: () => ({ style: { backgroundColor: 'transparent' } }) },
    { title: 'Quantity', dataIndex: 'quantity', key: 'quantity', onHeaderCell: () => ({ style: { backgroundColor: 'transparent', color: 'white' } }), onCell: () => ({ style: { backgroundColor: 'transparent' } }) },
    { title: 'Supplier', dataIndex: 'supplier', key: 'supplier', onHeaderCell: () => ({ style: { backgroundColor: 'transparent', color: 'white' } }), onCell: () => ({ style: { backgroundColor: 'transparent' } }) },
    { 
      title: 'Status', 
      dataIndex: 'status', 
      key: 'status',
      onHeaderCell: () => ({ style: { backgroundColor: 'transparent', color: 'white' } }), onCell: () => ({ style: { backgroundColor: 'transparent' } }),
      render: (status) => (
        <Tag color={status === 'Pending Inspection' ? 'warning' : status === 'Accepted' ? 'success' : 'error'}>
          {status}
        </Tag>
      )
    },
    { title: 'Expected Delivery', dataIndex: 'expectedDelivery', key: 'expectedDelivery', onHeaderCell: () => ({ style: { backgroundColor: 'transparent', color: 'white' } }), onCell: () => ({ style: { backgroundColor: 'transparent' } }) },
    {
      title: 'Actions',
      key: 'actions',
      onHeaderCell: () => ({ style: { backgroundColor: 'transparent', color: 'white' } }), onCell: () => ({ style: { backgroundColor: 'transparent' } }),
      render: (_, record) => (
        <Space>
          {!record.payment1 ? (
            <Button 
              type="primary"
              size="small"
              onClick={() => startPayment(record.productId)}
              disabled={record.status === 'Rejected'}
            >
              Accept & Pay 50%
            </Button>
          ) : record.status === 'delivered' ? (
            <Button 
              type="primary"
              size="small"
              onClick={() => startPayment(record.productId)}
              disabled={record.status === 'Rejected' || record.status === 'completed'}
            >
              Pay Balance
            </Button>
          ) : (
            <span style={{ color: '#faad14', fontSize: '12px' }}>
              <ClockCircleOutlined /> Waiting for delivery
            </span>
          )}
          <Button 
            type="primary" 
            size="small"
            icon={<CheckCircleOutlined />}
            onClick={() => {
              setSelectedProduct(record);
              setIsQualityCheckModal(true);
            }}
          >
            Quality Check
          </Button>
          <Button 
            type="default" 
            size="small"
            icon={<QrcodeOutlined />}
            onClick={handleQRScan}
          >
            Scan QR
          </Button>
          <Button 
            type="dashed" 
            size="small"
            icon={<StarOutlined />}
            onClick={() => {
              setSelectedProduct(record);
              setIsFeedbackModal(true);
            }}
          >
            Feedback
          </Button>
        </Space>
      )
    }
  ];

  // Remove notificationColumns since we're switching to List
const handleSubmitFeedback = async (values) => {
  try {
    const token = localStorage.getItem('token');
    const res = await fetch('http://localhost:5000/api/feedback', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ message: values.feedback })
    });
    if (!res.ok) throw new Error('Failed to submit feedback');
    message.success('Feedback submitted successfully');
    setIsFeedbackVisible(false);
  } catch (err) {
    message.error('Error submitting feedback');
  }
};

return (
 <Layout
      className="dashboard-layout"
      style={{
        minHeight: '100vh',
        background:  '#1C352D',
        borderRadius: '8px',
        backdropFilter: 'blur(10px)', // optional: adds a frosted glass effect
        border: '1px solid rgba(255, 255, 255, 0.3)'  
      }}
      
    >
     
      <Content style={{ padding: '24px',marginBottom:'20px',
                                         // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)'
                                        }}>
        <h2 style={{color:'white'}}>Hey {username || 'Retailer'}, Welcome !!</h2>
        <h2 style={{ color: 'white', marginBottom: '24px' }}>Retailer Dashboard</h2>


        {/* Logout Button */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 24 }}>
          <Button icon={<UserOutlined />} onClick={() => setIsProfileVisible(true)} style={{marginRight: 8 ,backgroundColor:'grey' }} />
          <Button icon={<MessageOutlined />} onClick={() => setIsFeedbackVisible(true)} style={{ marginRight: 8 ,backgroundColor:'grey' }} />
          <Button type="primary" danger icon={<LogoutOutlined />} onClick={handleLogout}>Logout</Button>
        </div>
        
        
        <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
          <Col span={8}>
            <Card hoverable style={{ borderRadius: '8px',backgroundColor: 'rgba(255, 255, 255, 0.2)',
                                        backdropFilter: 'blur(10px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                        boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)'
                                        }}>
              <Statistic
                title={<span style={{ color: '#fff' }}>Total Products</span>}
                value={totalProducts}
                prefix={<ShopOutlined style={{ color: '#fff' }} />}
                valueStyle={{ color: '#fff' }}
              />
            </Card>
          </Col>
          <Col span={8}>
          
            <Card hoverable style={{ borderRadius: '8px',backgroundColor: 'rgba(255, 255, 255, 0.2)',
                                        backdropFilter: 'blur(10px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                        boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)'
                                        }}>
              <Statistic
                title={<span style={{ color: '#fff' }}>In Stock</span>}
                value={inStock}
                prefix={<InboxOutlined style={{ color: '#fff' }} />}
                valueStyle={{ color: '#fff' }}
              />
            </Card>
          </Col>
          <Col span={8}>
            <Card hoverable style={{ borderRadius: '8px',backgroundColor: 'rgba(255, 255, 255, 0.2)',
                                        backdropFilter: 'blur(10px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                        boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)'
                                        }}>
              <Statistic
                title={<span style={{ color: '#fff' }}>Incoming Deliveries</span>}
                value={incoming}
                prefix={<SyncOutlined style={{ color: '#fff' }} />}
                valueStyle={{ color: '#fff' }}
              />
            </Card>
          </Col>
        </Row>

        <div style={{  padding: '24px', borderRadius: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' , backgroundColor: 'rgba(255, 255, 255, 0.2)',
                                      backdropFilter: 'blur(5px)', // optional: adds a frosted glass effect
                                      border: '1px solid rgba(255, 255, 255, 0.3)',
                                      boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)'  }}>


          <Card title="Notifications" style={{ color:'white',marginTop: '24px', borderRadius: '8px', backgroundColor: 'rgba(255, 255, 255, 0.2)',
                                        backdropFilter: 'blur(10px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                        }}>
            <List
              dataSource={notifications}
              renderItem={(item) => (
                <List.Item
                  style={{
                    backgroundColor: item.color === 'green' ? '#d4edda' : '#f8d7da',
                    borderRadius: 6,
                    padding: 12,
                    marginBottom: 10,
                  }}
                  actions={[
                    <Button
                      type="link"
                      onClick={() => acceptBatch(item.batchId._id || item.batchId)}
                      disabled={item.status === 'accepted' || item.batchId?.status === 'retailer_assigned' || item.batchId?.status === 'in_transit' || item.batchId?.status === 'delivered'}
                    >
                      <CheckCircleOutlined /> Accept
                    </Button>
                  ]}
                >
                  <List.Item.Meta
                    avatar={<BellOutlined style={{ fontSize: 20, color: '#1890ff' }} />}
                    title={<strong>📦 Batch Notification</strong>}
                    description={
                      <>
                        <div>{typeof item.message === 'object' ? JSON.stringify(item.message) : item.message}</div>
                        <div>Farmer: {item.batchId?.farmerId?.name || 'Unknown'}</div>
                        <div>Crop: {typeof item.batchId?.cropType === 'object' ? JSON.stringify(item.batchId?.cropType) : item.batchId?.cropType || 'Unknown'}</div>
                        <small>{new Date(item.createdAt).toLocaleString()}</small>
                      </>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>

          <Card title="Batches for Inspection" style={{ marginTop: '24px', borderRadius: '8px', backgroundColor: 'transparent',backdropFilter:'blur(15px)' }}>
              <Table 
                columns={columns}              
                dataSource={inventoryData} 
                pagination={{ pageSize: 5 }}
                style={{ marginTop: '16px', backgroundColor: 'transparent' }}
                className="transparent-table"
              />
            </Card>
          </div>
        </Content>

        {/* Modals */}
        <Modal
          title="Pay for Batch"
          visible={isPaymentModalVisible}
          onCancel={() => { setIsPaymentModalVisible(false); setOrderDetails(null); setPayingBatchId(null); }}
          footer={(() => {
            const payingBatch = inventoryData.find(b => String(b.productId) === String(payingBatchId));
            const onPay = orderDetails?.gateway === 'razorpay' ? proceedRazorpayPayment : confirmMockPayment;
            return [
              <Button key="cancel" onClick={() => { setIsPaymentModalVisible(false); setOrderDetails(null); setPayingBatchId(null); }}>Cancel</Button>,
              <Button key="pay" type="primary" loading={isVerifying} onClick={onPay} disabled={!orderDetails || (orderDetails?.gateway === 'razorpay' && !orderDetails?.keyId)}>
                Pay
              </Button>
            ];
          })()}
        >
          {orderDetails ? (
            (() => {
              const payingBatch = inventoryData.find(b => String(b.productId) === String(payingBatchId));
              const now = new Date();
              return (
                <div>
                  <Descriptions column={1} bordered size="small">
                    <Descriptions.Item label="Amount">
                      ₹{(orderDetails.amount / 100).toFixed(2)} {orderDetails.currency}
                    </Descriptions.Item>
                    <Descriptions.Item label="Farmer Name">
                      {payingBatch?.supplier || 'Unknown'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Crop">
                      {payingBatch?.name || 'Unknown'}
                    </Descriptions.Item>
                    <Descriptions.Item label="Date & Time">
                      {now.toLocaleString()}
                    </Descriptions.Item>
                    {payingBatch?.expectedDelivery && (
                      <Descriptions.Item label="Expected Delivery">
                        {payingBatch.expectedDelivery}
                      </Descriptions.Item>
                    )}
                    <Descriptions.Item label="Gateway">
                      {orderDetails.gateway}
                    </Descriptions.Item>
                  </Descriptions>
                </div>
              );
            })()
          ) : (
            <p>Creating order...</p>
          )}
        </Modal>
        <Modal
          title="Quality Check"
          visible={isQualityCheckModal}
          onCancel={() => { setIsQualityCheckModal(false); form.resetFields(); }}
          footer={null}
        >
          <Form onFinish={handleQualityCheck} layout="vertical" form={form}>
            <Form.Item name="visualInspection" label="Visual Inspection" rules={[{ required: true }]}>
              <Rate />
            </Form.Item>
            <Form.Item name="qualityPhotos" label="Quality Check Photos">
              <Upload
                listType="picture-card"
                maxCount={4}
                beforeUpload={() => false}
              >
                <div>
                  <CameraOutlined />
                  <div style={{ marginTop: 8 }}>Upload</div>
                </div>
              </Upload>
            </Form.Item>
            <Form.Item name="notes" label="Inspection Notes">
              <TextArea rows={4} />
            </Form.Item>
            <Form.Item name="decision" label="Decision" rules={[{ required: true }]}>
              <Space>
                <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => { form.setFieldsValue({ decision: 'Accepted' }); form.submit(); }}>Accept</Button>
                <Button danger icon={<CloseCircleOutlined />} onClick={() => { form.setFieldsValue({ decision: 'Rejected' }); form.submit(); }}>Reject</Button>
              </Space>
            </Form.Item>
          </Form>
        </Modal>

        <Modal
          title="Scan QR Code"
          visible={isQRModal}
          onCancel={() => setIsQRModal(false)}
          footer={null}
        >
          <div style={{ textAlign: 'center' }}>
            <Upload
              accept="image/*"
              showUploadList={false}
              beforeUpload={() => false}
            >
              <Button icon={<CameraOutlined />} type="primary" block>Scan QR Code</Button>
            </Upload>
            <div style={{ marginTop: '16px' }}>
              <p>Scan QR code to view complete product journey</p>
            </div>
          </div>
        </Modal>

        <Modal
          title="Send Feedback to Farmer"
          visible={isFeedbackModal}
          onCancel={() => setIsFeedbackModal(false)}
          footer={null}
        >
          <Form onFinish={handleFeedback} layout="vertical">
            <Form.Item name="rating" label="Product Quality Rating" rules={[{ required: true }]}>
              <Rate />
            </Form.Item>
            <Form.Item name="feedback" label="Feedback Message" rules={[{ required: true }]}>
              <TextArea rows={4} placeholder="Enter your feedback for the farmer" />
            </Form.Item>
            <Form.Item name="suggestions" label="Improvement Suggestions">
              <TextArea rows={3} placeholder="Any suggestions for improvement?" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" block>Send Feedback</Button>
            </Form.Item>
          </Form>
        </Modal>
        <Modal
          title="User Profile"
          visible={isProfileVisible}
          onCancel={() => setIsProfileVisible(false)}
          footer={null}
        >
          <p>Name: {userDetails.name}</p>
          <p>Email: {userDetails.email}</p>
          <p>Role: {userDetails.role}</p>
          <p>Phone: {userDetails.phone}</p>
          <p>Address: {userDetails.address}</p>
        </Modal>
        <Modal
          title="Submit Feedback"
          visible={isFeedbackVisible}
          onCancel={() => setIsFeedbackVisible(false)}
          footer={null}
        >
          <Form onFinish={handleSubmitFeedback}>
            <Form.Item name="feedback" rules={[{ required: true, message: 'Please enter your feedback' }]}>
              <Input.TextArea rows={4} placeholder="Enter yedback" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit">Submit</Button>
            </Form.Item>
          </Form>
        </Modal>
        
         <Modal
           title="Payment Details"
           visible={isPaymentDetailsModalVisible}
           onCancel={() => {
             setIsPaymentDetailsModalVisible(false);
             setPaymentDetails(null);
           }}
           footer={[
             <Button key="close" onClick={() => {
               setIsPaymentDetailsModalVisible(false);
               setPaymentDetails(null);
             }}>
               Close
             </Button>,
             <Button key="print" type="primary" onClick={printPaymentDetails} disabled={!paymentDetails}>
               Print
             </Button>
           ]}
           width={600}
         >
           {paymentDetails ? (
             <div>
               <Descriptions column={1} bordered size="small">
                 <Descriptions.Item label="Payment ID">
                   {paymentDetails.paymentId || 'N/A'}
                 </Descriptions.Item>
                 <Descriptions.Item label="Order ID">
                   {paymentDetails.orderId || 'N/A'}
                 </Descriptions.Item>
                 <Descriptions.Item label="Amount">
                   ₹{paymentDetails.amount ? (paymentDetails.amount / 100).toFixed(2) : '0.00'} {paymentDetails.currency || 'INR'}
                 </Descriptions.Item>
                 <Descriptions.Item label="Status">
                   <Tag color={paymentDetails.status === 'paid' ? 'green' : paymentDetails.status === 'failed' ? 'red' : 'orange'}>
                     {paymentDetails.status || 'Unknown'}
                   </Tag>
                 </Descriptions.Item>
                 <Descriptions.Item label="Gateway">
                   {paymentDetails.gateway || 'N/A'}
                 </Descriptions.Item>
                 <Descriptions.Item label="Farmer Name">
                   {paymentDetails.batch?.farmerName || 'Unknown'}
                 </Descriptions.Item>
                 <Descriptions.Item label="Crop Type">
                   {paymentDetails.batch?.cropType || 'Unknown'}
                 </Descriptions.Item>
                 <Descriptions.Item label="Quantity">
                   {paymentDetails.batch?.quantity || 0} kg
                 </Descriptions.Item>
                 <Descriptions.Item label="Price per kg">
                   ₹{paymentDetails.batch?.pricePerKg || '0.00'}
                 </Descriptions.Item>
                 <Descriptions.Item label="Payment Date">
                   {paymentDetails.paidAt ? new Date(paymentDetails.paidAt).toLocaleString() : 'N/A'}
                 </Descriptions.Item>
               </Descriptions>
             </div>
           ) : (
             <p>Loading payment details...</p>
           )}
         </Modal>
      </Layout>
    );
  };

export default RetailerDashboard;