import { Modal } from 'antd';
import { LogoutOutlined } from '@ant-design/icons';

// Shared logout confirmation with consistent design
export const showLogoutConfirm = (onConfirm) => {
  Modal.confirm({
    title: 'Confirm Logout',
    icon: <LogoutOutlined style={{ color: '#faad14' }} />,
    content: 'Are you sure you want to logout?',
    okText: 'Logout',
    cancelText: 'Cancel',
    centered: true,
    className: 'logout-confirm-modal',
    
    okButtonProps: {
      style: {
        backgroundColor: 'red',
        borderColor: '#52c41a',
        // boxShadow: 'inset 0 0 5px 5px rgb(107,144,60)',
      },
    },
    cancelButtonProps: {
      style: {
        borderColor: '#bfbfbf',
      },
    },
    onOk: onConfirm,
  });
};