require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const db = require('./db');
const { auth, adminOnly, SECRET } = require('./middleware/auth');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

const safeUser = u => ({ id:u.id, name:u.name, email:u.email, role:u.role, phone:u.phone, address:u.address });
const sign = u => jwt.sign({ id:u.id, email:u.email, role:u.role, name:u.name }, SECRET, { expiresIn:'2d' });
const money = n => Number(n);

app.get('/api/health', (req,res) => res.json({ ok:true, message:'ShopEasy API is running' }));

app.post('/api/auth/register', (req,res) => {
  const { name, email, password } = req.body || {};
  if (!name?.trim() || !email?.trim() || !password || password.length < 6)
    return res.status(400).json({ error:'Name, valid email and password (minimum 6 characters) are required.' });
  try {
    const info = db.prepare('INSERT INTO users(name,email,password_hash) VALUES (?,?,?)')
      .run(name.trim(), email.trim().toLowerCase(), bcrypt.hashSync(password,10));
    const user = db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid);
    res.status(201).json({ token:sign(user), user:safeUser(user) });
  } catch (e) {
    if (String(e).includes('UNIQUE')) return res.status(409).json({ error:'Email is already registered.' });
    res.status(500).json({ error:'Could not create account.' });
  }
});
app.post('/api/auth/login', (req,res) => {
  const { email, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(String(email || '').trim().toLowerCase());
  if (!user || !bcrypt.compareSync(password || '', user.password_hash))
    return res.status(401).json({ error:'Incorrect email or password.' });
  res.json({ token:sign(user), user:safeUser(user) });
});
app.get('/api/auth/me', auth, (req,res) => {
  const user = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!user) return res.status(401).json({ error:'User not found.' });
  res.json({ user:safeUser(user) });
});

app.get('/api/categories', (req,res) => res.json(db.prepare('SELECT * FROM categories ORDER BY name').all()));
app.post('/api/categories', auth, adminOnly, (req,res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ error:'Category name is required.' });
  try { const x=db.prepare('INSERT INTO categories(name) VALUES (?)').run(name); res.status(201).json(db.prepare('SELECT * FROM categories WHERE id=?').get(x.lastInsertRowid)); }
  catch { res.status(409).json({ error:'Category already exists.' }); }
});
app.put('/api/categories/:id', auth, adminOnly, (req,res) => {
  const name=String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ error:'Category name is required.' });
  try { const x=db.prepare('UPDATE categories SET name=? WHERE id=?').run(name,req.params.id); if(!x.changes)return res.status(404).json({error:'Category not found.'}); res.json({message:'Category updated.'}); }
  catch { res.status(409).json({error:'Category name already exists.'}); }
});
app.delete('/api/categories/:id', auth, adminOnly, (req,res) => {
  const x=db.prepare('DELETE FROM categories WHERE id=?').run(req.params.id);
  if(!x.changes)return res.status(404).json({error:'Category not found.'});
  res.json({message:'Category deleted.'});
});

app.get('/api/products', (req,res) => {
  const { search='', category='', page='1', sort='' }=req.query;
  const limit=8, p=Math.max(1,parseInt(page)||1), where=['p.is_active=1'], args=[];
  if(search){where.push('p.name LIKE ?');args.push(`%${search}%`);}
  if(category){where.push('p.category_id=?');args.push(Number(category));}
  const order=sort==='low'?'p.price ASC':sort==='high'?'p.price DESC':'p.id DESC';
  const clause=where.join(' AND ');
  const total=db.prepare(`SELECT COUNT(*) n FROM products p WHERE ${clause}`).get(...args).n;
  const rows=db.prepare(`SELECT p.*,c.name category_name FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`).all(...args,limit,(p-1)*limit);
  res.json({ products:rows, page:p, pages:Math.ceil(total/limit), total });
});
app.get('/api/products/:id', (req,res) => {
  const p=db.prepare('SELECT p.*,c.name category_name FROM products p LEFT JOIN categories c ON c.id=p.category_id WHERE p.id=? AND p.is_active=1').get(req.params.id);
  if(!p)return res.status(404).json({error:'Product not found.'});
  res.json(p);
});
app.post('/api/products', auth, adminOnly, (req,res) => {
  const {name,description='',price,stock,category_id,image_url=''}=req.body;
  if(!name?.trim() || !Number.isInteger(Number(price)) || Number(price)<0 || !Number.isInteger(Number(stock)) || Number(stock)<0)
    return res.status(400).json({error:'Enter product name, valid price in rupees and stock.'});
  const x=db.prepare('INSERT INTO products(name,description,price,stock,category_id,image_url) VALUES (?,?,?,?,?,?)')
    .run(name.trim(),description,Number(price),Number(stock),category_id||null,image_url);
  res.status(201).json({id:x.lastInsertRowid,message:'Product created.'});
});
app.put('/api/products/:id', auth, adminOnly, (req,res) => {
  const {name,description='',price,stock,category_id,image_url=''}=req.body;
  if(!name?.trim() || Number(price)<0 || Number(stock)<0 || !Number.isFinite(Number(price)) || !Number.isInteger(Number(stock)))
    return res.status(400).json({error:'Invalid product details.'});
  const x=db.prepare('UPDATE products SET name=?,description=?,price=?,stock=?,category_id=?,image_url=? WHERE id=?')
    .run(name.trim(),description,Number(price),Number(stock),category_id||null,image_url,req.params.id);
  if(!x.changes)return res.status(404).json({error:'Product not found.'});
  res.json({message:'Product updated.'});
});
app.delete('/api/products/:id', auth, adminOnly, (req,res) => {
  const x=db.prepare('UPDATE products SET is_active=0 WHERE id=?').run(req.params.id);
  if(!x.changes)return res.status(404).json({error:'Product not found.'});
  res.json({message:'Product deactivated.'});
});

app.get('/api/cart', auth, (req,res) => {
  const items=db.prepare(`SELECT ci.id item_id,ci.quantity,p.id product_id,p.name,p.price,p.stock,p.image_url,
    (ci.quantity*p.price) line_total FROM cart_items ci JOIN products p ON p.id=ci.product_id
    WHERE ci.user_id=? AND p.is_active=1`).all(req.user.id);
  res.json({items,total:items.reduce((s,i)=>s+i.line_total,0),count:items.reduce((s,i)=>s+i.quantity,0)});
});
app.post('/api/cart', auth, (req,res) => {
  const productId=Number(req.body.productId), quantity=Number(req.body.quantity||1);
  const p=db.prepare('SELECT * FROM products WHERE id=? AND is_active=1').get(productId);
  if(!p)return res.status(404).json({error:'Product not found.'});
  if(!Number.isInteger(quantity)||quantity<1||quantity>p.stock)return res.status(400).json({error:'Requested quantity is not available.'});
  const old=db.prepare('SELECT * FROM cart_items WHERE user_id=? AND product_id=?').get(req.user.id,productId);
  const next=(old?.quantity||0)+quantity;
  if(next>p.stock)return res.status(400).json({error:'Quantity exceeds available stock.'});
  if(old)db.prepare('UPDATE cart_items SET quantity=? WHERE id=?').run(next,old.id);
  else db.prepare('INSERT INTO cart_items(user_id,product_id,quantity) VALUES (?,?,?)').run(req.user.id,productId,quantity);
  res.status(201).json({message:'Added to cart.'});
});
app.put('/api/cart/:itemId', auth, (req,res) => {
  const q=Number(req.body.quantity);
  const item=db.prepare('SELECT ci.*,p.stock FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.id=? AND ci.user_id=?').get(req.params.itemId,req.user.id);
  if(!item)return res.status(404).json({error:'Cart item not found.'});
  if(!Number.isInteger(q)||q<1||q>item.stock)return res.status(400).json({error:'Quantity must be within available stock.'});
  db.prepare('UPDATE cart_items SET quantity=? WHERE id=?').run(q,item.id);res.json({message:'Cart updated.'});
});
app.delete('/api/cart/:itemId', auth, (req,res) => {
  db.prepare('DELETE FROM cart_items WHERE id=? AND user_id=?').run(req.params.itemId,req.user.id);res.json({message:'Item removed.'});
});

const placeOrder=db.transaction((userId,shipping)=>{
  const items=db.prepare(`SELECT ci.product_id,ci.quantity,p.name,p.price,p.stock FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.user_id=?`).all(userId);
  if(!items.length)throw new Error('Your cart is empty.');
  for(const i of items)if(i.quantity>i.stock)throw new Error(`${i.name} does not have enough stock.`);
  const total=items.reduce((s,i)=>s+i.price*i.quantity,0);
  const orderId=db.prepare(`INSERT INTO orders(user_id,total_amount,status,shipping_name,shipping_phone,shipping_address,city,pin_code,payment_method)
    VALUES (?,?, 'Placed',?,?,?,?,?,'COD')`).run(userId,total,shipping.name,shipping.phone,shipping.address,shipping.city,shipping.pinCode).lastInsertRowid;
  const add=db.prepare('INSERT INTO order_items(order_id,product_id,product_name,quantity,unit_price) VALUES (?,?,?,?,?)');
  const reduce=db.prepare('UPDATE products SET stock=stock-? WHERE id=?');
  items.forEach(i=>{add.run(orderId,i.product_id,i.name,i.quantity,i.price);reduce.run(i.quantity,i.product_id);});
  db.prepare('DELETE FROM cart_items WHERE user_id=?').run(userId);
  return {orderId,total};
});
app.post('/api/orders', auth, (req,res) => {
  const {name,phone,address,city,pinCode}=req.body||{};
  if(!name?.trim()||!/^[0-9]{10}$/.test(String(phone||''))||!address?.trim()||!city?.trim()||!/^[0-9]{6}$/.test(String(pinCode||'')))
    return res.status(400).json({error:'Enter name, 10-digit phone, address, city and 6-digit PIN code.'});
  try {res.status(201).json(placeOrder(req.user.id,{name:name.trim(),phone:String(phone),address:address.trim(),city:city.trim(),pinCode:String(pinCode)}));}
  catch(e){res.status(400).json({error:e.message});}
});
app.get('/api/orders', auth, (req,res) => res.json(db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC').all(req.user.id)));
app.get('/api/orders/:id', auth, (req,res) => {
  const order=db.prepare('SELECT * FROM orders WHERE id=?').get(req.params.id);
  if(!order)return res.status(404).json({error:'Order not found.'});
  if(order.user_id!==req.user.id&&req.user.role!=='admin')return res.status(403).json({error:'Not allowed.'});
  order.items=db.prepare('SELECT * FROM order_items WHERE order_id=?').all(order.id);res.json(order);
});
app.get('/api/admin/orders', auth, adminOnly, (req,res) => res.json(db.prepare(`SELECT o.*,u.name customer_name,u.email FROM orders o JOIN users u ON u.id=o.user_id ORDER BY o.id DESC`).all()));
app.patch('/api/admin/orders/:id/status', auth, adminOnly, (req,res) => {
  const allowed=['Placed','Shipped','Delivered','Cancelled'], status=req.body.status;
  if(!allowed.includes(status))return res.status(400).json({error:'Invalid order status.'});
  const x=db.prepare('UPDATE orders SET status=? WHERE id=?').run(status,req.params.id);
  if(!x.changes)return res.status(404).json({error:'Order not found.'});
  res.json({message:'Order status updated.'});
});
app.get('/api/admin/stats', auth, adminOnly, (req,res) => {
  res.json({
    products:db.prepare('SELECT COUNT(*) n FROM products WHERE is_active=1').get().n,
    orders:db.prepare('SELECT COUNT(*) n FROM orders').get().n,
    customers:db.prepare("SELECT COUNT(*) n FROM users WHERE role='customer'").get().n,
    sales:db.prepare("SELECT COALESCE(SUM(total_amount),0) n FROM orders WHERE status!='Cancelled'").get().n
  });
});
app.get('/api/admin/products', auth, adminOnly, (req,res) => res.json(db.prepare('SELECT p.*,c.name category_name FROM products p LEFT JOIN categories c ON c.id=p.category_id ORDER BY p.id DESC').all()));

require('./seed');
const port=process.env.PORT||3000;
app.listen(port,()=>console.log(`ShopEasy running at http://localhost:${port}`));
