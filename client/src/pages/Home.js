
import React from 'react';
import { Card, Row, Col, Typography, Button } from 'antd';
import { useNavigate } from 'react-router-dom';
import { FaLeaf, FaTruck, FaStore } from 'react-icons/fa';
import homeBg from '../assets/home.jpg';

const { Title, Paragraph } = Typography;

const Home = () => {
  const navigate = useNavigate();

  const roleCards = [
    {
      title: 'Farmer Portal',
      description: 'Log and track your produce from harvest to market',
      path: '/farmer',
      icon: <FaLeaf style={{ fontSize: '48px', color: '#52c41a' }} />,
      color: '#f6ffed'
    },
    {
      title: 'Transporter Portal',
      description: 'Manage shipments and delivery routes',
      path: '/transporter',
      icon: <FaTruck style={{ fontSize: '48px', color: '#1890ff' }} />,
      color: '#e6f7ff'
    },
    {
      title: 'Retailer Portal',
      description: 'Track incoming deliveries and manage inventory',
      path: '/retailer',
      icon: <FaStore style={{ fontSize: '48px', color: '#722ed1' }} />,
      color: '#f9f0ff'
    }
  ];

  return (
    <div className="home-container" style={{
      // height:'100%',
      // width:'100%',
      margin:'10px',
      padding: '50px',
      minHeight: '100vh',
      background: ` url(${homeBg})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat'

    }}>
      <div style={{
        textAlign: 'center',
        marginBottom: '60px',
        animation: 'fadeIn 1s ease-in'
      }}>
        <Title level={1} style={{
          paddingTop:'70px',
          fontSize: '3.5rem',
          color: '#2c3e50',
          marginBottom: '20px',
          textShadow: '2px 2px 4px rgba(0,0,0,0.1)'
        }}>
          AgriChain
        </Title>
        <Paragraph style={{
          fontSize: '1.5rem',
          color: '#34495e',
          maxWidth: '800px',
          margin: '0 auto'
        }}>
          Farm-to-Market Transparency Tracker
        </Paragraph>
        
      </div>

      <Row gutter={[32, 32]} justify="center">
        {roleCards.map((role, index) => (
          <Col xs={24} sm={12} md={8} key={index}>
            <Card
              hoverable
              style={{
                height: '100%',
                borderRadius: '15px',
                background: role.color,
                transition: 'all 0.3s ease',
                transform: 'translateY(0)',
              }}
              //onClick={() => navigate(role.path)}
              className="role-card"
            >
              <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                {role.icon}
              </div>
              <Title level={2} style={{ textAlign: 'center', marginBottom: '16px' }}>
                {role.title}
              </Title>
              <Paragraph style={{ textAlign: 'center', fontSize: '16px', color: '#666' }}>
                {role.description}
              </Paragraph>
            </Card>
          </Col>
        ))}
      </Row>

      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .role-card:hover {
          transform: translateY(-10px) !important;
          box-shadow: 0 12px 24px rgba(0,0,0,0.1);
        }
      `}</style>
     
      <div style={{ 
        marginTop: '20px', 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center' 
      }}>
          <Button
            type="primary"
            size="large"
            onClick={() => navigate('/login')}
            style={{
              marginRight: '16px',
              backgroundColor: '#1890ff',
              borderRadius: '8px',
              height: '48px',
              padding: '0 32px',
              fontSize: '16px'
            }}
          >
            Login
          </Button>
          <Button
            size="large"
            onClick={() => navigate('/register')}
            style={{
              backgroundColor: '#52c41a',
              color: 'white',
              borderRadius: '8px',
              height: '48px',
              padding: '0 32px',
              fontSize: '16px'
            }}
          >
            Register
          </Button>
        </div>
    </div>
  );
};

export default Home;