import React, { useState, useEffect, useCallback } from 'react';
import { Layout, Card, Row, Col, Statistic, Table, Button, Modal, Form, Input, Select, DatePicker, Tag, Space, Upload, Timeline, message } from 'antd';
import { showLogoutConfirm } from '../../services/ui';
import { BarChartOutlined, CheckCircleOutlined, ClockCircleOutlined, PlusOutlined, LineChartOutlined, UploadOutlined, FileDoneOutlined, LogoutOutlined, UserOutlined, MessageOutlined } from '@ant-design/icons';
import farmerDashboardBg from '../../assets/Farmer_Dashboard.jpg';


const { Content } = Layout;
const { Option } = Select;

const FarmerDashboard = () => {
  const [batches, setBatches] = useState([]);

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [isHistoryModalVisible, setIsHistoryModalVisible] = useState(false);
  const [isPaymentDetailsVisible, setIsPaymentDetailsVisible] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState(null);

  const [produceBatchData, setProduceBatchData] = useState([]);
const [activeBatches, setActiveBatches] = useState(0);
const [completed, setCompleted] = useState(0);
const [pending, setPending] = useState(0);



  const fetchBatches = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/batches/my', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) throw new Error('Failed to fetch batches');
      const data = await response.json();
      const formattedData = data.map((batch, index) => ({
        key: index.toString(),
        batchId: batch._id,
        cropType: batch.cropType,
        quantity: `${batch.quantityKg} kg`,
        status: batch.status,
        date: batch.harvestDate.toString().split('T')[0],
        history: batch.history || [], // Populate if history is available in backend
        amountPaid: batch.paidAt ? Number(batch.quantityKg) * Number(batch.pricePerKg) : 0
      }));
      setProduceBatchData(formattedData);
      setBatches(data);
      setActiveBatches(data.filter(b => b.status === 'assigned' || b.status === 'in_transit' || b.status === 'delivered').length);
      setCompleted(data.filter(b => b.status === 'Accepted').length);
      setPending(data.filter(b => b.status === 'pending').length);
    } catch (error) {
      message.error('Failed to load batches');
    }
  }, []);

  useEffect(() => {
    fetchBatches();
    const intervalId = setInterval(fetchBatches, 10000);  // every 10s
return () => clearInterval(intervalId); // cleanup on unmount

  }, [fetchBatches]);

  const columns = [
    
    { title: 'Batch ID', dataIndex: 'batchId', key: 'batchId' },
    { title: 'Crop Type', dataIndex: 'cropType', key: 'cropType' },
    { title: 'Quantity', dataIndex: 'quantity', key: 'quantity' },
    { 
      title: 'Status', 
      dataIndex: 'status', 
      key: 'status',
      render: (status) => {
        let color;
        switch (status) {
          case 'in_transit':
            color = 'processing';
            break;
          case 'Accepted':
            color = 'success';
            break;
          case 'completed':
            color = 'green';
            break;
          case 'Rejected':
            color = 'error';
            break;
          case 'delivered':
            color = 'geekblue';
            break;
          default:
            color = 'warning';
        }
        return <Tag color={color}>{status}</Tag>;
      }
    },
    { title: 'Date', dataIndex: 'date', key: 'date' },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Space>
          <Button 
            type="link" 
            icon={<LineChartOutlined />}
            onClick={() => {
              setSelectedBatch(record);
              setIsHistoryModalVisible(true);
            }}
          >
            Track
          </Button>
          <Button 
            type="link"
            onClick={() => {
              showPaymentDetails(record.batchId);
            }}
          >
            {`Amount: ₹${(record.amountPaid || 0).toFixed(2)}`}
          </Button>
        </Space>
      )
    }
  ];

  const handleAddBatch = async (values) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/batches/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          cropType: values.cropType,
          quantityKg: parseFloat(values.quantity),
          harvestDate: values.harvestDate.toISOString(),
          location: values.location,
          pricePerKg: parseFloat(values.pricePerKg),
          // retailerId if needed
        })
      });
      if (!response.ok) throw new Error('Failed to create batch');
      message.success('Batch added successfully');
      setIsModalVisible(false);
      fetchBatches(); // Refresh the dashboard data
    } catch (error) {
      message.error('Failed to add batch: ' + error.message);
    }
  };

  const [username, setUsername] = useState('');
  const [isProfileVisible, setIsProfileVisible] = useState(false);
  const [isFeedbackVisible, setIsFeedbackVisible] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [userDetails, setUserDetails] = useState({});

  const fetchNotifications = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/notifications', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to fetch notifications');
      const data = await response.json();
      // You can set notifications state if needed
      // setNotifications(data);
    } catch (err) {
      message.error('Failed to load notifications');
    }
  };

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user'));
    setUsername(user?.name || 'Farmer');
    setUserDetails(user);
    fetchBatches();
    fetchNotifications();
  }, []);

  const handleLogout = () => {
    showLogoutConfirm(() => {
      localStorage.clear();
      message.success('Logged out successfully');
      window.location.href = '/login';
    });
  };

  const handleSubmitFeedback = async () => {
    try {
      const token = localStorage.getItem('token');
      await fetch('http://localhost:5000/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ message: feedbackMessage })
      });
      message.success('Feedback submitted');
      setIsFeedbackVisible(false);
      setFeedbackMessage('');
    } catch (err) {
      message.error('Error submitting feedback');
    }
  };

  const showPaymentDetails = async (batchId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/payments/farmer/batch/${batchId}` , {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) {
        if (response.status === 404) {
          // Fallback: build details from batch data, enrich retailer name via details endpoint
          const batch = batches.find(b => String(b._id) === String(batchId));
          if (batch) {
            let retailerName = 'Unknown';
            try {
              const dres = await fetch(`http://localhost:5000/api/batches/${batchId}/details`, {
                headers: { 'Authorization': `Bearer ${token}` }
              });
              if (dres.ok) {
                const d = await dres.json();
                retailerName = d?.retailerName || retailerName;
              }
            } catch (_) {}

            const amountPaise = Number(batch.quantityKg) * Number(batch.pricePerKg) * 100;
            const fallback = {
              paymentId: null,
              orderId: null,
              amount: isNaN(amountPaise) ? 0 : amountPaise,
              currency: 'INR',
              status: batch.paidAt ? 'paid' : 'Unknown',
              gateway: 'N/A',
              paidAt: batch.paidAt || null,
              batch: {
                id: batch._id,
                cropType: batch.cropType,
                quantity: batch.quantityKg,
                retailerName,
                pricePerKg: batch.pricePerKg
              }
            };
            setPaymentDetails(fallback);
            setIsPaymentDetailsVisible(true);
            // message.warning('No payment record found; showing batch details.');
            return;
          }
        }
        message.warning('Failed to fetch payment details');
        return;
      }
      const data = await response.json();
      setPaymentDetails(data);
      setIsPaymentDetailsVisible(true);
    } catch (err) {
      message.error('Error loading payment details');
    }
  };

  const statusColor = (s) => {
    switch ((s || '').toLowerCase()) {
      case 'created': return 'processing';
      case 'paid': return 'success';
      case 'failed': return 'error';
      case 'refunded': return 'default';
      default: return 'warning';
    }
  };

  const printPaymentDetails = () => {
    const d = paymentDetails || {};
    const amountINR = typeof d.amount === 'number' ? (d.amount / 100).toFixed(2) : '0.00';
    const paidAtStr = d.paidAt ? new Date(d.paidAt).toLocaleString() : 'N/A';
    const html = `
      <html>
        <head>
          <title>Payment Details</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; }
            h2 { margin-bottom: 16px; }
            table { width: 100%; border-collapse: collapse; }
            td { padding: 8px; border-bottom: 1px solid #eee; }
            .label { color: #555; width: 30%; }
            .value { color: #000; }
          </style>
        </head>
        <body>
          <h2>Payment Details</h2>
          <table>
            <tr><td class="label">Payment ID</td><td class="value">${d.paymentId || 'N/A'}</td></tr>
            <tr><td class="label">Order ID</td><td class="value">${d.orderId || 'N/A'}</td></tr>
            <tr><td class="label">Amount</td><td class="value">₹${amountINR} ${d.currency || 'INR'}</td></tr>
            <tr><td class="label">Status</td><td class="value">${d.status || 'Unknown'}</td></tr>
            <tr><td class="label">Gateway</td><td class="value">${d.gateway || 'N/A'}</td></tr>
            <tr><td class="label">Retailer Name</td><td class="value">${d.batch?.retailerName || 'Unknown'}</td></tr>
            <tr><td class="label">Crop Type</td><td class="value">${d.batch?.cropType || 'N/A'}</td></tr>
            <tr><td class="label">Quantity</td><td class="value">${d.batch?.quantity || 0} kg</td></tr>
            <tr><td class="label">Price per kg</td><td class="value">₹${typeof d.batch?.pricePerKg === 'number' ? d.batch.pricePerKg : 'N/A'}</td></tr>
            <tr><td class="label">Payment Date</td><td class="value">${paidAtStr}</td></tr>
          </table>
        </body>
      </html>
    `;

    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
  };

return (
    <Layout className="dashboard-layout">
      <Content style={{ padding: '24px' }}>  
        <div style={{ 
          background: `#1C352D`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          padding: '24px', 
          borderRadius: '8px', 
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          position: 'relative'
          
        }}>
          {/* Add an overlay to ensure content readability */}
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.3)', // dark overlay for better contrast and visibility
            borderRadius: '8px'
          }}></div>
          
          {/* Wrap all existing content in a div with relative position */}
          <div className="white-text" style={{ position: 'relative' }}>
            <h2>Hey {username},Welcome !!</h2>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h1 style={{ margin: 0, color: '#FFFFFF' }}>Farmer Dashboard</h1>
              <div>
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setIsModalVisible(true)} style={{ marginRight: '16px',backgroundColor: '#52c41a', borderColor: '#52c41a' }}>Add New Batch</Button>
                <Button type="primary" icon={<UserOutlined />} onClick={() => setIsProfileVisible(true)} style={{ marginRight: 8 ,backgroundColor:'grey' }} />
                <Button type="primary" icon={<MessageOutlined />} onClick={() => setIsFeedbackVisible(true)} style={{ marginRight: 8 ,backgroundColor:'grey'}} />
                <Button
                  type="primary"
                  danger
                  icon={<LogoutOutlined />}
                  onClick={handleLogout}
                >
                  Logout
                </Button>
              </div>
            </div>
            
            <Row gutter={[16, 16]}>
              <Col span={8}>
                <Card hoverable style={{ borderRadius: '8px',backgroundColor: 'rgba(255, 255, 255, 0.2)', // semi-transparent white
                                        backdropFilter: 'blur(15px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                        boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)'
                                        
                                        }}>
                  <Statistic 
                    title="Active Batches"
                    value={activeBatches}
                    prefix={<BarChartOutlined style={{ color: '#FFFFFF',}} />}
                    valueStyle={{ color: '#FFFFFF' }}
                  />
                </Card>
              </Col>
              <Col span={8}>
                <Card hoverable style={{ borderRadius: '8px',backgroundColor: 'rgba(255, 255, 255, 0.2)', // semi-transparent white
                                        backdropFilter: 'blur(15px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                         boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
                  <Statistic
                    title="Completed Deliveries"
                    value={completed}
                    prefix={<CheckCircleOutlined style={{ color: '#FFFFFF' }} />}
                    valueStyle={{ color: '#FFFFFF' }}
                  />
                </Card>
              </Col>
              <Col span={8}>
                <Card hoverable style={{ borderRadius: '8px',backgroundColor: 'rgba(255, 255, 255, 0.2)', // semi-transparent white
                                        backdropFilter: 'blur(15px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                         boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
                  <Statistic
                    title="Pending Shipments"
                    value={pending}
                    prefix={<ClockCircleOutlined style={{ color: '#FFFFFF' }} />}
                    valueStyle={{ color: '#FFFFFF' }}
                  />
                </Card>
              </Col>
            </Row>
      
            <Card style={{ marginTop: '24px', borderRadius: '8px',backgroundColor: 'rgba(255, 255, 255, 0.2)', // semi-transparent white
                                        backdropFilter: 'blur(15px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                         boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)'}}>
              <Table 
                columns={columns} 
                dataSource={produceBatchData} 
                pagination={{ pageSize: 5 }}
                style={{ marginTop: '16px',backgroundColor: 'rgba(253, 253, 253, 0.2)', // semi-transparent white
                                       // backdropFilter: 'blur(15px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)' }}
              />
            </Card>
          </div>
        </div>

        <Modal
          title="Add New Batch"
          visible={isModalVisible}
          onCancel={() => setIsModalVisible(false)}
          footer={null}
        >
          <Form onFinish={handleAddBatch} layout="vertical">
            <Form.Item name="cropType" label="Crop Type" rules={[{ required: true }]}>
              <Input placeholder="Enter crop type" />
            </Form.Item>
            <Form.Item name="quantity" label="Quantity (kg)" rules={[{ required: true }]}>
              <Input type="number" />
            </Form.Item>
            <Form.Item name="harvestDate" label="Harvest Date" rules={[{ required: true }]}>
              <DatePicker 
                style={{ width: '100%' }} 
                disabledDate={(current) => current && current < new Date().setHours(0, 0, 0, 0)}
              />
            </Form.Item>
            <Form.Item name="location" label="Location" rules={[{ required: true }]}> 
              <Input placeholder="Enter location" />
            </Form.Item>
            <Form.Item name="pricePerKg" label="Price per kg (₹)" rules={[{ required: true, message: 'Please enter price per kg' }]}> 
              <Input type="number" min={1} step={0.01} />
            </Form.Item>
            <Form.Item name="photos" label="Upload Photos">
              <Upload
                listType="picture"
                maxCount={5}
                multiple
                beforeUpload={() => false}
              >
                <Button icon={<UploadOutlined />}>Upload Photos</Button>
              </Upload>
            </Form.Item>
            <Form.Item name="certifications" label="Quality Certifications">
              <Upload
                listType="text"
                maxCount={3}
                beforeUpload={() => false}
              >
                <Button icon={<FileDoneOutlined />}>Upload Certifications</Button>
              </Upload>
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" block>Add Batch</Button>
            </Form.Item>
          </Form>
        </Modal>

        <Modal
          title="Payment Details"
          visible={isPaymentDetailsVisible}
          onCancel={() => setIsPaymentDetailsVisible(false)}
          footer={[
            <Button key="print" type="primary" onClick={printPaymentDetails}>Print</Button>,
            <Button key="close" onClick={() => setIsPaymentDetailsVisible(false)}>Close</Button>
          ]}
        >
          <div>
            <p><strong>Payment ID:</strong> {paymentDetails?.paymentId || 'N/A'}</p>
            <p><strong>Order ID:</strong> {paymentDetails?.orderId || 'N/A'}</p>
            <p><strong>Amount:</strong> {`₹${typeof paymentDetails?.amount === 'number' ? (paymentDetails.amount/100).toFixed(2) : '0.00'} ${paymentDetails?.currency || 'INR'}`}</p>
            <p><strong>Status:</strong> <Tag color={statusColor(paymentDetails?.status)}>{paymentDetails?.status || 'Unknown'}</Tag></p>
            <p><strong>Gateway:</strong> {paymentDetails?.gateway || 'N/A'}</p>
            <p><strong>Retailer Name:</strong> {paymentDetails?.batch?.retailerName || 'Unknown'}</p>
            <p><strong>Crop Type:</strong> {paymentDetails?.batch?.cropType || 'N/A'}</p>
            <p><strong>Quantity:</strong> {`${paymentDetails?.batch?.quantity || 0} kg`}</p>
            <p><strong>Price per kg:</strong> {typeof paymentDetails?.batch?.pricePerKg === 'number' ? `₹${paymentDetails.batch.pricePerKg}` : 'N/A'}</p>
            <p><strong>Payment Date:</strong> {paymentDetails?.paidAt ? new Date(paymentDetails.paidAt).toLocaleString() : 'N/A'}</p>
          </div>
        </Modal>

        <Modal 
          title="Batch History"
          visible={isHistoryModalVisible}
          onCancel={() => setIsHistoryModalVisible(false)}
          footer={[
            <Button key="close" onClick={() => setIsHistoryModalVisible(false)}>
              Close
            </Button>
          ]}
        >
          {selectedBatch && (
            <>
            
              <p><strong>Batch ID:</strong> {selectedBatch.batchId}</p>
              <p><strong>Crop Type:</strong> {selectedBatch.cropType}</p>
              <Timeline >
                {selectedBatch.history.map((item, index) => (
                  <Timeline.Item key={index}>
                    <p>{item.status}</p>
                    <p style={{ fontSize: '12px', color: '#888',backgroundColor:'grey' }}>{item.time}</p>
                  </Timeline.Item>
                ))}
              </Timeline>
            </>
          )}
        </Modal>
      </Content>
      <Modal 
          title="User Profile"
          visible={isProfileVisible}
          onCancel={() => setIsProfileVisible(false)}
          footer={null}
         
        >
          <p>Name: {userDetails.name}</p>
          <p>Email: {userDetails.email}</p>
          <p>Role: {userDetails.role}</p>
          {/* Add more details as needed */}
        </Modal>
        <Modal
          title="Submit Feedback"
          visible={isFeedbackVisible}
          onOk={handleSubmitFeedback}
          onCancel={() => setIsFeedbackVisible(false)}
        >
          <Form>
            <Form.Item>
              <Input.TextArea
                value={feedbackMessage}
                onChange={(e) => setFeedbackMessage(e.target.value)}
                placeholder="Enter your feedback"
              />
            </Form.Item>
          </Form>
        </Modal>
    </Layout>
  );
};

export default FarmerDashboard;