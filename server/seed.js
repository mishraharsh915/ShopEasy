const bcrypt = require('bcryptjs');
const db = require('./db');

const categories = ['Electronics', 'Fashion', 'Home & Kitchen'];
const addCategory = db.prepare('INSERT OR IGNORE INTO categories(name) VALUES (?)');
categories.forEach(c => addCategory.run(c));

const cat = Object.fromEntries(db.prepare('SELECT id,name FROM categories').all().map(x => [x.name, x.id]));
const products = [
  ['Wireless Headphones','Comfortable everyday wireless headphones.',2499,18,'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700',cat.Electronics],
  ['Smart Watch','Smart watch with activity and notification features.',3299,12,'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=700',cat.Electronics],
  ['Bluetooth Speaker','Portable speaker for music at home or outdoors.',1799,20,'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=700',cat.Electronics],
  ['Classic Backpack','Daily backpack with multiple compartments.',1299,15,'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=700',cat.Fashion],
  ['Running Shoes','Lightweight shoes for daily walks and runs.',2199,9,'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=700',cat.Fashion],
  ['Cotton T-Shirt','Soft cotton casual t-shirt.',599,30,'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=700',cat.Fashion],
  ['Desk Lamp','Minimal desk lamp for study and work.',899,11,'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=700',cat['Home & Kitchen']],
  ['Coffee Mug Set','Simple ceramic mugs for everyday use.',499,25,'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=700',cat['Home & Kitchen']],
  ['Wall Clock','Modern wall clock for your room.',799,8,'https://images.unsplash.com/photo-1563861826100-9cb868fdbe1c?w=700',cat['Home & Kitchen']],
  ['Laptop Sleeve','Protective sleeve for your laptop.',999,14,'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=700',cat.Electronics],
  ['Sunglasses','Classic everyday sunglasses.',699,17,'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=700',cat.Fashion],
  ['Water Bottle','Reusable bottle for daily hydration.',399,22,'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=700',cat['Home & Kitchen']],
  ['Keyboard','Compact keyboard for your desk setup.',1499,7,'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=700',cat.Electronics],
  ['Cushion Cover','Decorative cushion cover.',349,19,'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?w=700',cat['Home & Kitchen']],
  ['Denim Jacket','Casual denim jacket.',2799,6,'https://images.unsplash.com/photo-1543076447-215ad9ba6923?w=700',cat.Fashion]
];
const addProduct = db.prepare(`INSERT INTO products(name,description,price,stock,image_url,category_id)
 SELECT ?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM products WHERE name=?)`);
products.forEach(p => addProduct.run(p[0],p[1],p[2],p[3],p[4],p[5],p[0]));

const email = process.env.ADMIN_EMAIL || 'admin@shopeasy.local';
const password = process.env.ADMIN_PASSWORD || 'Admin@123';
if (!db.prepare('SELECT id FROM users WHERE email=?').get(email)) {
  db.prepare('INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,?)')
    .run(process.env.ADMIN_NAME || 'ShopEasy Admin', email, bcrypt.hashSync(password, 10), 'admin');
}
console.log('Database seeded. Admin:', email);
