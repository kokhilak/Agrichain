import React, { useState } from 'react';
import { Card, Form, Input, Select, Button, message } from 'antd';

const { TextArea } = Input;
const { Option } = Select;

const Feedback = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const onFinish = async (values) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/admin/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(values)
      });

      if (!response.ok) throw new Error('Failed to submit feedback');
      
      message.success('Feedback submitted successfully');
      form.resetFields();
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card title="Feedback & Issue Tracker" style={{ maxWidth: 600, margin: '20px auto' }}>
      <Form form={form} onFinish={onFinish} layout="vertical">
        <Form.Item
          name="type"
          label="Type"
          rules={[{ required: true, message: 'Please select type' }]}
        >
          <Select placeholder="Select type">
            <Option value="bug">Bug Report</Option>
            <Option value="suggestion">Suggestion</Option>
          </Select>
        </Form.Item>
        <Form.Item
          name="message"
          label="Description"
          rules={[{ required: true, message: 'Please enter description' }]}
        >
          <TextArea rows={4} placeholder="Describe the bug or suggestion" />
        </Form.Item>
        <Form.Item>
          <Button type="primary" htmlType="submit" loading={loading}>
            Submit Feedback
          </Button>
        </Form.Item>
      </Form>
    </Card>
  );
};

export default Feedback;