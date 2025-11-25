import React, { useState } from 'react';
import { Form, Input, Button, Card, Typography, Select, message } from 'antd';
import {UserOutlined,LockOutlined,PhoneOutlined,MailOutlined,HomeOutlined, EnvironmentOutlined} from '@ant-design/icons';
import { useNavigate, Link } from 'react-router-dom';
import registerBg from '../assets/Register_page.jpg';

const { Title } = Typography;
const { Option } = Select;

const Register = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const onFinish = async (values) => {
    setLoading(true);
    try {
      const { confirmPassword, ...registrationData } = values;
      const response = await fetch('http://localhost:5000/api/users/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(registrationData),
      });

      const data = await response.json();

      if (!response.ok) {
        await message.error(data.message || 'Registration failed');
        return;
      }

      await message.success('Registration successful! Please login.');
      navigate('/login');

    } catch (error) {
      await message.error('An error occurred during registration. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      background: ` url(${registerBg})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    }}>
      <Card
        style={{
          width: '100%',
          maxWidth: '400px',
          boxShadow: '0 4px 8px rgba(0,0,0,0.1)',
          borderRadius: '15px',
          backgroundColor: 'rgba(255, 255, 255, 0.2)', // semi-transparent white
          backdropFilter: 'blur(5px)', 
          border: '1px solid rgba(255, 255, 255, 0.3)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '30px' }}>
          <Title level={2}>Register for AgriChain</Title>
        </div>

        <Form
          form={form}
          name="register"
          onFinish={onFinish}
          layout="vertical"
          scrollToFirstError
        >
          <Form.Item name="name" rules={[{ required: true, message: 'Please input your name!' }]}>
            <Input prefix={<UserOutlined />} placeholder="Full Name" size="large" />
          </Form.Item>

          <Form.Item name="email"
            rules={[
              { required: true, message: 'Please input your email!' },
              { type: 'email', message: 'Please enter a valid email!' }
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="Email" size="large" />
          </Form.Item>

          <Form.Item name="phone"
            rules={[
              { required: true, message: 'Please input your phone number!' },
              { pattern: /^[0-9]{10}$/, message: 'Please enter a valid 10-digit phone number' }
            ]}
          >
            <Input prefix={<PhoneOutlined />} placeholder="Phone Number" size="large" />
          </Form.Item>

          <Form.Item name="address" rules={[{ required: true, message: 'Please input your address!' }]}>
            <Input prefix={<HomeOutlined />} placeholder="Address" size="large" />
          </Form.Item>

          <Form.Item name="city" rules={[{ required: true, message: 'Please input your city!' }]}>
            <Input prefix={<EnvironmentOutlined />} placeholder="City" size="large" />
          </Form.Item>

          <Form.Item name="state" rules={[{ required: true, message: 'Please input your state!' }]}>
            <Input prefix={<EnvironmentOutlined />} placeholder="State" size="large" />
          </Form.Item>

          <Form.Item name="role" rules={[{ required: true, message: 'Please select your role!' }]}>
            <Select placeholder="Select your role" size="large">
              <Option value="farmer">Farmer</Option>
              <Option value="transporter">Transporter</Option>
              <Option value="retailer">Retailer</Option>
            </Select>
          </Form.Item>

          <Form.Item name="password"
            rules={[
              { required: true, message: 'Please input your password!' },
              { min: 6, message: 'Password must be at least 6 characters long' }
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Password" size="large" />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            dependencies={['password']}
            rules={[
              { required: true, message: 'Please confirm your password!' },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('The passwords do not match!'));
                },
              }),
            ]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Confirm Password" size="large" />
          </Form.Item>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={loading}
              style={{ height: '40px', fontSize: '16px' }}
            >
              Register
            </Button>
          </Form.Item>

          <Form.Item style={{ marginBottom: 0 }}>
            <div style={{ textAlign: 'center' }}>
              <span>Already registered? </span>
              <Link to="/login">Login here</Link>
            </div>
          </Form.Item>
        </Form>
      </Card>
    </div>
  );
};

export default Register;
