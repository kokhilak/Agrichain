import React, { useState, useEffect, useCallback } from 'react';
import { Layout, Card, Table, Input, Select, Row, Col, Button, message, Tabs, Space } from 'antd';
import { showLogoutConfirm } from '../../services/ui';
import { LogoutOutlined, UserOutlined, MessageOutlined } from '@ant-design/icons';
import { List, Avatar, Modal, Form } from 'antd';

const { Content } = Layout;
const { Search } = Input;
const { Option } = Select;

const AdminDashboard = () => {
  const [users, setUsers] = useState([]);
  const [completedBatches, setCompletedBatches] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [allBatches, setAllBatches] = useState([]);
  const [batchStatusFilter, setBatchStatusFilter] = useState('');
  const [batchStartDate, setBatchStartDate] = useState('');
  const [batchEndDate, setBatchEndDate] = useState('');
  const [batchStats, setBatchStats] = useState([]);
  const [feedbacks, setFeedbacks] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [paymentGatewayFilter, setPaymentGatewayFilter] = useState('');
  const [isProfileVisible, setIsProfileVisible] = useState(false);
  const [isFeedbackVisible, setIsFeedbackVisible] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [userDetails, setUserDetails] = useState({});
   const [selectedUser, setSelectedUser] = useState(null);
   const [isEditModalVisible, setIsEditModalVisible] = useState(false);

  const fetchUsers = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/admin/users?role=${roleFilter}&search=${searchText}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch users');
      const data = await res.json();
      setUsers(data);
    } catch (err) {
      message.error(err.message);
    }
  }, [roleFilter, searchText]);

  const fetchCompletedBatches = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/admin/batches/completed', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch completed batches');
      const data = await res.json();
      console.log("Completed Batches Data:", data);
      setCompletedBatches(data);
    } catch (err) {
      message.error(err.message);
    }
  }, []);

  const fetchAllBatches = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/admin/batches?status=${batchStatusFilter}&startDate=${batchStartDate}&endDate=${batchEndDate}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch batches');
      const data = await res.json();
      console.log("All Batches Data:", data);
      setAllBatches(data);
    } catch (err) {
      message.error(err.message);
    }
  }, [batchStatusFilter, batchStartDate, batchEndDate]);

  const fetchBatchStats = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/admin/batches/stats', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch batch stats');
      const data = await res.json();
      setBatchStats(data);
    } catch (err) {
      message.error(err.message);
    }
  }, []);

  const fetchFeedbacks = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:5000/api/feedback', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      setFeedbacks(data);
    } catch (err) {
      message.error('Error loading feedbacks');
    }
  };

  const fetchPayments = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/admin/payments?status=${paymentStatusFilter}&gateway=${paymentGatewayFilter}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to fetch payments');
      const data = await res.json();
      console.log('Fetched payments:', data); // Log the fetched data
      setPayments(data);
    } catch (err) {
      message.error(err.message);
    }
  }, [paymentStatusFilter, paymentGatewayFilter]);

  useEffect(() => {
    fetchUsers();
    fetchCompletedBatches();
  }, [fetchUsers, fetchCompletedBatches]);

  useEffect(() => {
    fetchAllBatches();
    fetchBatchStats();
  }, [fetchAllBatches, fetchBatchStats]);

  useEffect(() => {
    fetchFeedbacks();
  }, []); // Note: removed fetchFeedbacks from dependency as it's not a dependency

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user'));
    if (user) {
      setUserDetails(user);
    }
  }, []);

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
      fetchFeedbacks(); // Refresh feedbacks
    } catch (err) {
      message.error('Error submitting feedback');
    }
  };

  const handleLogout = () => {
    showLogoutConfirm(() => {
      localStorage.clear();
      message.success('Logged out successfully');
      window.location.href = '/login';
    });
  };

  const handleEdit = (user) => {
    setSelectedUser(user);
    setIsEditModalVisible(true);
  };

  const handleEditUser = (user) => {
    console.log("Edit user:", user);
    // Implement user edit logic here
  };

  const handleEditBatch = (batch) => {
    console.log("Edit batch:", batch);
    // Implement batch edit logic here
  };

  const handleUpdate = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:5000/api/admin/users/${selectedUser._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(selectedUser)
      });
      if (!res.ok) throw new Error('Failed to update user');
      message.success('User updated successfully');
      setIsEditModalVisible(false);
      fetchUsers();
    } catch (err) {
      message.error(err.message);
    }
  };

  const userColumns = [
    {
      title: <span style={{ color: 'white' }}>Name</span>,
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: <span style={{ color: 'white' }}>Email</span>,
      dataIndex: 'email',
      key: 'email',
    },
    {
      title: <span style={{ color: 'white' }}>Role</span>,
      dataIndex: 'role',
      key: 'role',
    },
    {
      title: <span style={{ color: 'white' }}>Phone</span>,
      dataIndex: 'phone',
      key: 'phone',
    },
    {
      title: <span style={{ color: 'white' }}>City</span>,
      dataIndex: 'city',
      key: 'city',
    },
    {
      title: <span style={{ color: 'white' }}>Actions</span>,
      key: 'actions',
      render: (text, record) => (
        <Space size="middle">
          <Button onClick={() => handleEditUser(record)}>Edit</Button>
        </Space>
      ),
    },
  ];

  const batchColumns = [
    {
      title: <span style={{ color: 'white' }}>Batch Name</span>,
      dataIndex: 'cropType',
      key: 'cropType',
    },
    {
      title: <span style={{ color: 'white' }}>Start Date</span>,
      dataIndex: 'assignedAt',
      key: 'assignedAt',
      render: (text) => {
        console.log("Start Date Raw:", text);
        return text ? new Date(text).toLocaleDateString() : '-';
      },
    },
    {
      title: <span style={{ color: 'white' }}>End Date</span>,
      dataIndex: 'deliveredAt',
      key: 'deliveredAt',
      render: (text) => {
        console.log("End Date Raw:", text);
        return text ? new Date(text).toLocaleDateString() : '-';
      },
    },
    {
      title: <span style={{ color: 'white' }}>Status</span>,
      dataIndex: 'status',
      key: 'status',
    },
    {
      title: <span style={{ color: 'white' }}>Actions</span>,
      key: 'actions',
      render: (text, record) => (
        <Space size="middle">
          <Button onClick={() => handleEditBatch(record)}>Edit</Button>
        </Space>
      ),
    },
  ];

  const paymentColumns = [
    {
      title: <span style={{ color: 'white' }}>Payment ID</span>,
      dataIndex: 'paymentId',
      key: 'paymentId',
      render: (text) => text || 'N/A',
    },
    {
      title: <span style={{ color: 'white' }}>Order ID</span>,
      dataIndex: 'orderId',
      key: 'orderId',
    },
    {
      title: <span style={{ color: 'white' }}>Amount (₹)</span>,
      dataIndex: 'amount',
      key: 'amount',
      render: (text) => `₹${(text / 100).toFixed(2)}`, // Convert from paise to rupees
    },
    {
      title: <span style={{ color: 'white' }}>Status</span>,
      dataIndex: 'status',
      key: 'status',
      render: (text) => (
        <span style={{ 
          color: text === 'paid' ? '#52c41a' : 
                 text === 'failed' ? '#ff4d4f' : '#faad14',
          fontWeight: 'bold'
        }}>
          {text?.toUpperCase()}
        </span>
      ),
    },
    {
      title: <span style={{ color: 'white' }}>Gateway</span>,
      dataIndex: 'gateway',
      key: 'gateway',
      render: (text) => text?.toUpperCase(),
    },
    {
      title: <span style={{ color: 'white' }}>Farmer</span>,
      key: 'farmer',
      render: (text, record) => record.batchId?.farmerId?.name || 'Unknown',
    },
    {
      title: <span style={{ color: 'white' }}>Retailer</span>,
      key: 'retailer',
      render: (text, record) => record.retailerId?.name || 'Unknown',
    },
    {
      title: <span style={{ color: 'white' }}>Crop Type</span>,
      key: 'cropType',
      render: (text, record) => record.batchId?.cropType || 'Unknown',
    },
    {
      title: <span style={{ color: 'white' }}>Paid At</span>,
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: (text) => text ? new Date(text).toLocaleString() : 'Pending',
    },
  ];

  return (
    <Layout style={{ minHeight: '100vh', background:'#1C352D'}}>
      <Content style={{ padding: '24px' }}>
    
        <Row justify="space-between" style={{ marginBottom: 24 }}>
          <h1 style={{ margin: 0, color: 'white' }}>Admin Dashboard</h1>
          <div style={{position:'relative',top:'30px',right:'15px'}}>
            <Button icon={<UserOutlined />} onClick={() => setIsProfileVisible(true)} style={{marginRight: 8 ,backgroundColor:'grey'}} />
            <Button icon={<MessageOutlined />} onClick={() => setIsFeedbackVisible(true)} style={{ marginRight: 8 ,backgroundColor:'grey' }} />
            <Button type="primary" danger icon={<LogoutOutlined />} onClick={handleLogout}>Logout</Button>
          </div>
        </Row>

        <Tabs defaultActiveKey="1" style={{ color: 'white', }}>
            <Tabs.TabPane tab={<span style={{ color: 'white' }}>User Management</span>} key="1">
            <Card title={<span style={{ color: 'white' }}>User Management</span>} style={{ marginBottom: 24, backdropFilter: 'blur(10px)', backgroundColor: 'rgba(236, 235, 222, 0.18)',color:'white',boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
              <Row gutter={16} style={{ marginBottom: 16 }}>
                <Col>
                  <Select 
                    placeholder="Filter by Role" 
                    style={{ width: 200, color: 'white' }} 
                    value={roleFilter} 
                    onChange={setRoleFilter}
                  >
                    <Option value="" style={{ color: 'white' }}>All Roles</Option>
                    <Option value="farmer" style={{ color: 'white' }}>Farmer</Option>
                    <Option value="transporter" style={{ color: 'white' }}>Transporter</Option>
                    <Option value="retailer" style={{ color: 'white' }}>Retailer</Option>
                    <Option value="admin" style={{ color: 'white' }}>Admin</Option>
                  </Select>
                </Col>
                <Col>
                  <Search 
                    placeholder="Search by name or email" 
                    onSearch={(value) => setSearchText(value)} 
                    style={{ width: 300, color: 'white' }} 
                  />
                </Col>
              </Row>
              <Table 
                style={{backdropFilter: 'blur(15px)', backgroundColor: 'rgba(52, 79, 31, 0.1)', border: '1px solid #C2A68C', color: 'white'}}
                columns={userColumns} 
                dataSource={users} 
                rowKey="_id" 
                pagination={{ pageSize: 10 }}
              />
            </Card>
          </Tabs.TabPane>
          <Tabs.TabPane tab={<span style={{ color: 'white' }}>Completed Batches</span>} key="2">
            <Card title={<span style={{ color: 'white' }}>Completed Batches</span>} style={{ marginBottom: 24, backdropFilter: 'blur(15px)', backgroundColor: 'rgba(236, 235, 222, 0.18)',boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
              <Table 
                style={{ backdropFilter: 'blur(15px)', backgroundColor: 'transparent' }}
                columns={batchColumns} 
                dataSource={completedBatches} 
                rowKey='_id' 
                pagination={{ pageSize: 10 }}
              />
            </Card>
          </Tabs.TabPane>
          <Tabs.TabPane tab={<span style={{ color: 'white' }}>All Batches</span>} key="3">
            <Card title={<span style={{ color: 'white' }}>All Batches</span>} style={{ marginBottom: 24, backdropFilter: 'blur(15px)', backgroundColor: 'rgba(236, 235, 222, 0.18)',boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
              <Row gutter={16} style={{ marginBottom: 16 }}>
                <Col>
                  <Select 
                    placeholder="Filter by Status" 
                    style={{ width: 200, color: 'white' }} 
                    value={batchStatusFilter} 
                    onChange={setBatchStatusFilter}
                  >
                    <Option value="" style={{ color: 'white' }}>All Status</Option>
                    <Option value="pending" style={{ color: 'white' }}>Pending</Option>
                    <Option value="assigned" style={{ color: 'white' }}>Assigned</Option>
                    <Option value="in_transit" style={{ color: 'white' }}>In Transit</Option>
                    <Option value="delivered" style={{ color: 'white' }}>Delivered</Option>
                  </Select>
                </Col>
                <Col>
                  <Input placeholder="Start Date (YYYY-MM-DD)" value={batchStartDate} onChange={(e) => setBatchStartDate(e.target.value)} style={{ width: 200, color: 'white' }} />
                </Col>
                <Col>
                  <Input placeholder="End Date (YYYY-MM-DD)" value={batchEndDate} onChange={(e) => setBatchEndDate(e.target.value)} style={{ width: 200, color: 'white' }} />
                </Col>
                <Col>
                  <Button onClick={fetchAllBatches}>Apply Filters</Button>
                </Col>
              </Row>
              <Table columns={batchColumns} dataSource={allBatches} rowKey="_id" />
            </Card>
          </Tabs.TabPane>
          <Tabs.TabPane tab={<span style={{ color: 'white' }}>Batch Statistics (Per Month)</span>} key="4">
            <Card title={<span style={{ color: 'white' }}>Batch Statistics (Per Month)</span>} style={{ marginBottom: 24, backdropFilter: 'blur(15px)', backgroundColor: 'rgba(236, 235, 222, 0.18)',boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
              <Table 
                style={{ backdropFilter: 'blur(15px)', backgroundColor: 'transparent', }}
                columns={[
                  { title: <span style={{ color: 'white' }}>Month</span>, dataIndex: '_id', key: '_id' },
                  { title: <span style={{ color: 'white' }}>Total Batches</span>, dataIndex: 'count', key: 'count' },
                ]} 
                dataSource={batchStats} 
                rowKey="_id" 
              />
            </Card>
          </Tabs.TabPane>

          <Tabs.TabPane tab={<span style={{ color: 'white' }}>Payment Transactions</span>} key="5">
            <Card title={<span style={{ color: 'white' }}>Payment Transactions</span>} style={{ marginBottom: 24, backdropFilter: 'blur(15px)', backgroundColor: 'rgba(236, 235, 222, 0.18)',boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
              <Row gutter={16} style={{ marginBottom: 16 }}>
                <Col>
                  <Select 
                    placeholder="Filter by Status" 
                    style={{ width: 200, color: 'white' }} 
                    value={paymentStatusFilter} 
                    onChange={setPaymentStatusFilter}
                  >
                    <Option value="" style={{ color: 'white' }}>All Status</Option>
                    <Option value="created" style={{ color: 'white' }}>Created</Option>
                    <Option value="attempted" style={{ color: 'white' }}>Attempted</Option>
                    <Option value="paid" style={{ color: 'white' }}>Paid</Option>
                    <Option value="failed" style={{ color: 'white' }}>Failed</Option>
                  </Select>
                </Col>
                <Col>
                  <Select 
                    placeholder="Filter by Gateway" 
                    style={{ width: 200, color: 'white' }} 
                    value={paymentGatewayFilter} 
                    onChange={setPaymentGatewayFilter}
                  >
                    <Option value="" style={{ color: 'white' }}>All Gateways</Option>
                    <Option value="razorpay" style={{ color: 'white' }}>Razorpay</Option>
                  </Select>
                </Col>
                <Col>
                  <Button onClick={fetchPayments}>Refresh</Button>
                </Col>
              </Row>
              <Table 
                style={{ backdropFilter: 'blur(15px)', backgroundColor: 'transparent',color:'white' }}
                columns={paymentColumns} 
                dataSource={payments} 
                rowKey="_id" 
                pagination={{ pageSize: 10 }}
              />
            </Card>
          </Tabs.TabPane>

          <Tabs.TabPane tab={<span style={{ color: 'white' }}>Feedback & Issue Tracker</span>} key="6">
            <Card title={<span style={{ color: 'white' }}>Feedback & Issue Tracker</span>} style={{marginBottom: 24, backdropFilter: 'blur(15px)', backgroundColor: 'rgba(236, 235, 222, 0.18)',boxShadow:' inset 0px 0px 5px 5px rgb(107,144,60)' }}>
              <Table 
                style={{ backdropFilter: 'blur(15px)', backgroundColor: 'transparent',color:'white' }}
                columns={[ 
                  { title: 'User', render: (text, record) => record.userId?.name || 'Unknown' },   
                  { title: 'Role', dataIndex: 'role', key: 'role' },
                  { title: 'Message', dataIndex: 'message', key: 'message' }, 
                  { title: 'Created At', dataIndex: 'createdAt', key: 'createdAt', render: (text) => new Date(text).toLocaleString() },
                ]} 
                dataSource={feedbacks} 
                rowKey="_id" 
              />
            </Card>
          </Tabs.TabPane>
        </Tabs>
        
        <Modal
          title="User Profile"
          visible={isProfileVisible}
          onCancel={() => setIsProfileVisible(false)}
          footer={null}
        >
          <p>Name: {userDetails.name || 'N/A'}</p>
          <p>Email: {userDetails.email || 'N/A'}</p>
          <p>Role: {userDetails.role || 'N/A'}</p>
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

        <Modal
          title="Edit User"
          visible={isEditModalVisible}
          onOk={handleUpdate}
          onCancel={() => setIsEditModalVisible(false)}
        >
          <Form layout="vertical">
            <Form.Item label="Name">
              <Input value={selectedUser?.name || ''} onChange={(e) => setSelectedUser({ ...selectedUser, name: e.target.value })} />
            </Form.Item>
            <Form.Item label="Email">
              <Input value={selectedUser?.email || ''} onChange={(e) => setSelectedUser({ ...selectedUser, email: e.target.value })} />
            </Form.Item>
            <Form.Item label="Phone">
              <Input value={selectedUser?.phone || ''} onChange={(e) => setSelectedUser({ ...selectedUser, phone: e.target.value })} />
            </Form.Item>
            <Form.Item label="City">
              <Input value={selectedUser?.city || ''} onChange={(e) => setSelectedUser({ ...selectedUser, city: e.target.value })} />
            </Form.Item>
            <Form.Item label="Role">
              <Select value={selectedUser?.role || ''} onChange={(value) => setSelectedUser({ ...selectedUser, role: value })}>
                <Option value="farmer">Farmer</Option>
                <Option value="transporter">Transporter</Option>
                <Option value="retailer">Retailer</Option>
                <Option value="admin">Admin</Option>
              </Select>
            </Form.Item>
          </Form>
        </Modal>
      </Content>
    </Layout>
  );
};

export default AdminDashboard;