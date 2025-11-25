

import React, { useState, useEffect } from 'react';
import {
  Layout,
  Card,
  Row,
  Col,
  Statistic,
  Table,
  Tag,
  Space,
  Button,
  Progress,
  Modal,
  Form,
  Input,
  Upload,
  List,
  message,
  Select
} from 'antd';
import {
  CarOutlined,
  EnvironmentOutlined,
  CheckCircleOutlined,
  LoadingOutlined,
  CameraOutlined,
  UploadOutlined,
  BellOutlined,
  LogoutOutlined,
  UserOutlined,
  MessageOutlined
} from '@ant-design/icons';

import transporterDashboardBg from '../../assets/transporter_Dashboard.jpg';
import { showLogoutConfirm } from '../../services/ui';

const { Content } = Layout;
const { Option } = Select;

const TransporterDashboard = () => {
  const [username, setUsername] = useState('');
  const [shipmentData, setShipmentData] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activeShipments, setActiveShipments] = useState(0);
  const [totalRoutes, setTotalRoutes] = useState(0);
  const [completedDeliveries, setCompletedDeliveries] = useState(0);

  const [isStatusModalVisible, setIsStatusModalVisible] = useState(false);
  const [isQRModalVisible, setIsQRModalVisible] = useState(false);
  const [selectedShipment, setSelectedShipment] = useState(null);
  const [isProfileVisible, setIsProfileVisible] = useState(false);
  const [isFeedbackVisible, setIsFeedbackVisible] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [userDetails, setUserDetails] = useState({});

  // Load user, shipments and notifications on mount
  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user'));
    setUsername(user?.name || 'User');
    setUserDetails(user);
    fetchShipments();
    fetchNotifications();
  }, []);

  // Fetch shipments assigned to transporter
  const fetchShipments = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/batches/transporter', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      // Display all batches without filtering
      const acceptedBatches = data;
      const formatted = acceptedBatches.map((batch, idx) => ({
        key: idx,
        shipmentId: batch._id,
        origin: batch.location,
        destination: batch.retailerId ? 'Retailer Location' : 'Unknown',
        status: batch.status.charAt(0).toUpperCase() + batch.status.slice(1),
        eta: 'Pending',
        progress:
          batch.status === 'delivered'
            ? 100
            : batch.status === 'in_transit'
            ? 50
            : 0,
        farmer: batch.farmerId?.name || 'Unknown',
        crop: batch.cropType || 'Unknown'
      }));
      setShipmentData(formatted);
      setActiveShipments(acceptedBatches.filter(b => b.status === 'in_transit').length);
      setTotalRoutes(acceptedBatches.length);
      setCompletedDeliveries(acceptedBatches.filter(b => b.status === 'delivered').length);
    } catch (err) {
      message.error('Error loading shipments');
    }
  };

  // Fetch batch notifications
  const fetchNotifications = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/notifications', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setNotifications(data);
    } catch {
      message.error('Error loading notifications');
    }
  };

  // Confirm and perform logout
  const handleLogout = () => {
    showLogoutConfirm(() => {
      localStorage.clear();
      message.success('Logged out successfully');
      window.location.href = '/login';
    });
  };

  // Submit updated shipment status
  // const handleStatusUpdate = values => {
  //   console.log('Status update:', values);
  //   message.success('Shipment status updated');
  //   setIsStatusModalVisible(false);
  //   // TODO: call backend API to persist status update
  // };
  const handleStatusUpdate = async (values) => {
  const { status, driverNote } = values;
  try {
    const token = localStorage.getItem('token');
    const res = await fetch(
      `http://localhost:5000/api/batches/${selectedShipment.shipmentId}/status`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status, driverNote })
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Update failed');
    message.success('Status updated successfully');
    setIsStatusModalVisible(false);
    await fetchShipments();
    await fetchNotifications();
  } catch (err) {
    message.error(err.message || 'Failed to update status');
  }
};

  // Accept a batch from notification
  const handleAcceptBatch = async batchId => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(
        `http://localhost:5000/api/batches/${batchId._id || batchId}/transporter-accept`,
        {
          method: 'POST',
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to accept batch');
      message.success('Batch accepted successfully');
      await fetchShipments();
      await fetchNotifications();
    } catch (err) {
      message.error(err.message || 'Error accepting batch');
    }
  };

  // Start GPS location tracking
  const startLocationTracking = () => {
    if (navigator.geolocation) {
      navigator.geolocation.watchPosition(
        pos => {
          message.info(
            `GPS: ${pos.coords.latitude.toFixed(
              5
            )}, ${pos.coords.longitude.toFixed(5)}`
          );
        },
        () => message.error('GPS access denied'),
        { enableHighAccuracy: true }
      );
    }
  };

  // Mark batch as delivered
  const handleMarkDelivered = async (batchId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/transporter/mark-delivered`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ batchId })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to mark delivered');
      message.success('Batch marked as delivered');
      await fetchShipments();
      await fetchNotifications();
    } catch (err) {
      message.error(err.message || 'Error marking delivered');
    }
  };

  // Table column definitions
  const columns = [
    { title: 'Shipment ID', dataIndex: 'shipmentId', key: 'shipmentId' },
    { title: 'Farmer', dataIndex: 'farmer', key: 'farmer' },
    { title: 'Crop', dataIndex: 'crop', key: 'crop' },
    { title: 'Origin', dataIndex: 'origin', key: 'origin' },
    { title: 'Destination', dataIndex: 'destination', key: 'destination' },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: status => (
        <Tag color={status === 'In Transit' ? 'processing' : 'success'}>
          {status === 'In Transit' ? (
            <>
              <LoadingOutlined /> In Transit
            </>
          ) : (
            status
          )}
        </Tag>
      )
    },
    { title: 'ETA', dataIndex: 'eta', key: 'eta' },
    {
      title: 'Progress',
      dataIndex: 'progress',
      key: 'progress',
      render: progress => <Progress percent={progress} size="small" />
    },
    // In the columns definition, update the actions column
    {
      title: 'Actions',
      key: 'actions',
      render: (_, record) => (
        <Space>
          <Button
            type="primary"
            size="small"
            onClick={() => {
              setSelectedShipment(record);
              setIsStatusModalVisible(true);
            }}
          >
            Update
          </Button>
          <Button
            type="default"
            size="small"
            icon={<CheckCircleOutlined />}
            onClick={() => handleMarkDelivered(record.shipmentId)}
            disabled={record.status === 'Delivered'}
          >
            Mark Delivered
          </Button>
        </Space>
      )
    }
  ];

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

  return (
    <Layout>
       
    
      
      <Content style={{ padding: 24 }}>
        {/* Header & Logout */}
        <div
          style={{
            background: '#1C352D',
           //background:'green',
            padding: 24,
            borderRadius: 8,
            backgroundSize:'cover',
            minHeight:'80v',
            maxWidth:'100%',
             backgroundAttachment: 'fixed',
             backgroundRepeat:'no-repeat' 
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              marginBottom: '24',
              position:'relative',
              top:'50px',
              
            }}
          >
            <Button type="primary" icon={<UserOutlined />} onClick={() => setIsProfileVisible(true)} style={{ marginRight: 8 ,backgroundColor:'grey' }} />
            <Button type="primary" icon={<MessageOutlined />} onClick={() => setIsFeedbackVisible(true)} style={{ marginRight: 8,backgroundColor:'grey' }} />
            <Button
              type="primary"
              danger
              icon={<LogoutOutlined />}
              onClick={handleLogout}
            >
              Logout
            </Button>
          </div>

          {/* Greeting & GPS */}
          <h2 style={{color:'white'}}>Hey {username}, Welcome!</h2>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 24
            }}
          >
            <h1 style={{color:'white'}}>Transporter Dashboard</h1>
            <Button
              type="primary"
              icon={<EnvironmentOutlined />}
              onClick={startLocationTracking}
            >
              Start GPS
            </Button>
          </div>

          {/* Statistics Cards */}
          <Row gutter={16}>
            <Col span={8}>
              <Card hoverable style={{ borderRadius: '8px',backgroundColor: 'rgba(255, 255, 255, 0.2)', // semi-transparent white
                                        backdropFilter: 'blur(10px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                         boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)'
                                        }}>
                                            
                <Statistic
                  title="Active Shipments"
                  titleStyle={{ color: '#000000', fontWeight: '600' }}
                  value={activeShipments}
                  prefix={<CarOutlined />}
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card hoverable style={{  borderRadius: '8px',backgroundColor: 'rgba(255, 255, 255, 0.2)', // semi-transparent white
                                        backdropFilter: 'blur(10px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                         boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
                <Statistic
                  title="Total Routes"
                  value={totalRoutes}
                  prefix={<EnvironmentOutlined />}
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card hoverable style={{ borderRadius: '8px',backgroundColor: 'rgba(255, 255, 255, 0.2)', // semi-transparent white
                                        backdropFilter: 'blur(10px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                         boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
                <Statistic
               
                  title="Completed Deliveries"
                  value={completedDeliveries}
                  prefix={<CheckCircleOutlined />}
                />
              </Card>
            </Col>
          </Row>

          {/* Shipments Table */}
          <Card style={{ marginTop: 24,backgroundColor: 'rgba(255, 255, 255, 0.2)', // semi-transparent white
                                        backdropFilter: 'blur(10px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                         boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
            <Table
              columns={columns}
              dataSource={shipmentData}
              pagination={{ pageSize: 5 }}
              style={{ marginTop: 24,backgroundColor: 'rgba(255, 255, 255, 0.2)', // semi-transparent white
                                        backdropFilter: 'blur(10px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)' }}
            />
          </Card>

          {/* Notifications List */}
          <Card title="Notifications" style={{ marginTop: 24,backgroundColor: 'rgba(255, 255, 255, 0.2)', // semi-transparent white
                                        backdropFilter: 'blur(10px)', // optional: adds a frosted glass effect
                                        border: '1px solid rgba(255, 255, 255, 0.3)',
                                         boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
            <List
              dataSource={notifications}
              renderItem={item => (
                <List.Item
                  style={{
                    background: item.color === 'green' ? '#d4edda' : '#f8d7da',
                    borderRadius: 6,
                    padding: 12,
                    marginBottom: 10,
                  }}
                  actions={[
                    <Button
                      type="link"
                      onClick={() => handleAcceptBatch(item.batchId)}
                      disabled={item.status === 'accepted'}
                    >
                      <CheckCircleOutlined /> Accept
                    </Button>
                  ]}
                >
                  <List.Item.Meta
                    avatar={<BellOutlined style={{ fontSize: 20, color: '#1890ff' }} />}
                    title={<strong>📦 Batch Notification</strong>}
                    description={<>
                      <div>{typeof item.message === 'object' ? JSON.stringify(item.message) : item.message}</div>
                      <div>Farmer: {item.batchId?.farmerId?.name || 'Unknown'}</div>
                      <div>Crop: {typeof item.batchId?.cropType === 'object' ? JSON.stringify(item.batchId?.cropType) : item.batchId?.cropType || 'Unknown'}</div>
                      <small>{new Date(item.createdAt).toLocaleString()}</small>
                    </>}
                  />
                </List.Item>
              )}
            />
          </Card>
        </div>

        {/* Status Update Modal */}
        <Modal
          title="Update Shipment Status"
          visible={isStatusModalVisible}
          onCancel={() => setIsStatusModalVisible(false)}
          footer={null}
        >
          <Form
            layout="vertical"
            onFinish={handleStatusUpdate}
            initialValues={{
              status: selectedShipment?.status
            }}
          >
            <Form.Item
              name="status"
              label="New Status"
              rules={[{ required: true }]}
            >
              <Select placeholder="Select status">
                <Option value="in_transit">In Transit</Option>
                <Option value="delivered">Delivered</Option>
                <Option value="failed">Failed</Option>
              </Select>
            </Form.Item>

            <Form.Item name="driverNote" label="Driver Notes">
              <Input.TextArea rows={3} />
            </Form.Item>

            <Form.Item name="photo" label="Upload Photo">
              <Upload
                listType="picture"
                maxCount={1}
                beforeUpload={() => false}
              >
                <Button icon={<CameraOutlined />}>Upload Delivery Photo</Button>
              </Upload>
            </Form.Item>

            <Form.Item>
              <Button type="primary" htmlType="submit" block>
                Update Status
              </Button>
            </Form.Item>
          </Form>
        </Modal>

        
        
        {/* QR Scan Modal */}
        <Modal
          title="Scan QR Code"
          visible={isQRModalVisible}
          onCancel={() => setIsQRModalVisible(false)}
          footer={null}
        >
          <div style={{ textAlign: 'center' }}>
            <Upload
              accept="image/*"
              listType="picture"
              maxCount={1}
              beforeUpload={() => false}
              showUploadList
            >
              <Button icon={<UploadOutlined />}>Upload QR Image</Button>
            </Upload>
            <p style={{ marginTop: 16 }}>Or use camera to scan</p>
            <Button icon={<CameraOutlined />} type="primary">
              Open Camera
            </Button>
          </div>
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
          {/* Add more */}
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
        
      </Content>
    </Layout>
  );
};

export default TransporterDashboard;