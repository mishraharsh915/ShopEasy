const API='';
const token=()=>localStorage.getItem('shopeasy_token');
const user=()=>{try{return JSON.parse(localStorage.getItem('shopeasy_user'));}catch{return null;}};
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN');
async function request(url,options={}) {
  const headers={'Content-Type':'application/json',...(options.headers||{})};
  if(token())headers.Authorization='Bearer '+token();
  const res=await fetch(API+url,{...options,headers});
  let data={};try{data=await res.json();}catch{}
  if(!res.ok)throw new Error(data.error||'Something went wrong.');
  return data;
}
function nav(){
 const u=user();
 document.getElementById('nav').innerHTML=`<a class="brand" href="/">ShopEasy</a><div class="nav-links">
 <a href="/">Home</a>${u?`<a href="/cart.html">Cart</a><a href="/orders.html">My Orders</a>${u.role==='admin'?'<a href="/admin/dashboard.html">Admin</a>':''}<span>${escapeHtml(u.name)}</span><a href="#" id="logout">Logout</a>`:`<a href="/login.html">Login</a><a href="/register.html">Register</a>`}</div>`;
 document.getElementById('logout')?.addEventListener('click',e=>{e.preventDefault();localStorage.removeItem('shopeasy_token');localStorage.removeItem('shopeasy_user');location.href='/';});
}
function escapeHtml(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function showMessage(el,msg,error=false){el.innerHTML=`<div class="message ${error?'error':''}">${escapeHtml(msg)}</div>`;}
function requireLogin(){if(!user()){location.href='/login.html';return false;}return true;}
function requireAdmin(){if(!user()||user().role!=='admin'){location.href='/login.html';return false;}return true;}
document.addEventListener('DOMContentLoaded',()=>{nav();const page=document.body.dataset.page;if(page==='home')loadProducts();if(page==='login')authForm('login');if(page==='register')authForm('register');if(page==='cart')loadCart();if(page==='checkout')loadCheckout();if(page==='orders')loadOrders();if(page==='product')loadProduct();if(page==='admin-dashboard')loadStats();if(page==='admin-products')loadAdminProducts();if(page==='admin-orders')loadAdminOrders();});

async function loadProducts(page=1){
 const grid=document.getElementById('products'), params=new URLSearchParams({page});
 const search=document.getElementById('search').value,category=document.getElementById('category').value,sort=document.getElementById('sort').value;
 if(search)params.set('search',search);if(category)params.set('category',category);if(sort)params.set('sort',sort);
 try{
  const [data,cats]=await Promise.all([request('/api/products?'+params),request('/api/categories')]);
  document.getElementById('category').innerHTML='<option value="">All categories</option>'+cats.map(c=>`<option value="${c.id}" ${String(category)===String(c.id)?'selected':''}>${escapeHtml(c.name)}</option>`).join('');
  grid.innerHTML=data.products.length?data.products.map(p=>`<article class="product"><img src="${escapeHtml(p.image_url||'')}" alt="${escapeHtml(p.name)}" onerror="this.src='https://placehold.co/600x400?text=ShopEasy'"><div class="product-body"><span class="muted">${escapeHtml(p.category_name||'General')}</span><h3>${escapeHtml(p.name)}</h3><div class="price">${money(p.price)}</div><span class="muted">${p.stock>0?p.stock+' in stock':'Out of stock'}</span><div class="actions"><a class="btn light" href="/product.html?id=${p.id}">Details</a><button class="btn" ${p.stock<1?'disabled':''} onclick="addToCart(${p.id})">Add to Cart</button></div></div></article>`).join(''):'<div class="empty">No products found.</div>';
  document.getElementById('pagination').innerHTML=Array.from({length:data.pages},(_,i)=>`<button class="btn ${i+1===data.page?'dark':'light'}" onclick="loadProducts(${i+1})">${i+1}</button>`).join('');
 }catch(e){showMessage(document.getElementById('notice'),e.message,true);}
}
async function addToCart(id){if(!requireLogin())return;try{await request('/api/cart',{method:'POST',body:JSON.stringify({productId:id,quantity:1})});alert('Product added to cart.');}catch(e){alert(e.message);}}
function authForm(type){
 const form=document.getElementById('authForm'),notice=document.getElementById('notice');
 form.addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(form),body=Object.fromEntries(fd.entries());try{const data=await request('/api/auth/'+type,{method:'POST',body:JSON.stringify(body)});localStorage.setItem('shopeasy_token',data.token);localStorage.setItem('shopeasy_user',JSON.stringify(data.user));location.href=data.user.role==='admin'?'/admin/dashboard.html':'/';}catch(err){showMessage(notice,err.message,true);}});
}
async function loadProduct(){
 const id=new URLSearchParams(location.search).get('id'),root=document.getElementById('productDetail');
 try{const p=await request('/api/products/'+id);root.innerHTML=`<div class="detail"><img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}"><div><span class="muted">${escapeHtml(p.category_name||'')}</span><h1>${escapeHtml(p.name)}</h1><div class="price">${money(p.price)}</div><p>${escapeHtml(p.description)}</p><p>${p.stock>0?'Available ('+p.stock+' left)':'Out of stock'}</p><button class="btn" ${p.stock<1?'disabled':''} onclick="addToCart(${p.id})">Add to Cart</button></div></div>`;}catch(e){showMessage(root,e.message,true);}
}
async function loadCart(){
 if(!requireLogin())return;const root=document.getElementById('cartContent');
 try{const d=await request('/api/cart');root.innerHTML=d.items.length?`<div class="table-wrap"><table><thead><tr><th>Product</th><th>Price</th><th>Quantity</th><th>Total</th><th></th></tr></thead><tbody>${d.items.map(i=>`<tr><td>${escapeHtml(i.name)}</td><td>${money(i.price)}</td><td><input class="field" style="width:75px" type="number" min="1" max="${i.stock}" value="${i.quantity}" onchange="updateCart(${i.item_id},this.value)"></td><td>${money(i.line_total)}</td><td><button class="btn danger" onclick="removeCart(${i.item_id})">Remove</button></td></tr>`).join('')}</tbody></table></div><div class="total">Grand total: ${money(d.total)}</div><a class="btn" href="/checkout.html">Proceed to Checkout</a>`:'<div class="empty">Your cart is empty. <a href="/">Start shopping</a></div>';}catch(e){showMessage(root,e.message,true);}
}
async function updateCart(id,q){try{await request('/api/cart/'+id,{method:'PUT',body:JSON.stringify({quantity:Number(q)})});loadCart();}catch(e){alert(e.message);loadCart();}}
async function removeCart(id){try{await request('/api/cart/'+id,{method:'DELETE'});loadCart();}catch(e){alert(e.message);}}
async function loadCheckout(){
 if(!requireLogin())return;const root=document.getElementById('checkoutContent');
 try{const d=await request('/api/cart');if(!d.items.length){root.innerHTML='<p>Your cart is empty.</p>';return;}document.getElementById('checkoutTotal').textContent=money(d.total);
 document.getElementById('checkoutForm').addEventListener('submit',async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.target).entries());try{const order=await request('/api/orders',{method:'POST',body:JSON.stringify(body)});location.href='/success.html?id='+order.orderId+'&total='+order.total;}catch(err){showMessage(document.getElementById('notice'),err.message,true);}});
 }catch(e){showMessage(root,e.message,true);}
}
async function loadOrders(){if(!requireLogin())return;const root=document.getElementById('ordersContent');try{const rows=await request('/api/orders');root.innerHTML=rows.length?`<div class="table-wrap"><table><tr><th>Order ID</th><th>Date</th><th>Total</th><th>Status</th><th>Details</th></tr>${rows.map(o=>`<tr><td>#${o.id}</td><td>${escapeHtml(o.created_at)}</td><td>${money(o.total_amount)}</td><td><span class="badge">${escapeHtml(o.status)}</span></td><td><a class="btn light" href="/order.html?id=${o.id}">View</a></td></tr>`).join('')}</table></div>`:'<div class="empty">No orders yet.</div>';}catch(e){showMessage(root,e.message,true);}}
async function loadStats(){if(!requireAdmin())return;try{const d=await request('/api/admin/stats');document.getElementById('stats').innerHTML=`<div class="stat">Products<strong>${d.products}</strong></div><div class="stat">Orders<strong>${d.orders}</strong></div><div class="stat">Customers<strong>${d.customers}</strong></div><div class="stat">Sales<strong>${money(d.sales)}</strong></div>`;}catch(e){showMessage(document.getElementById('notice'),e.message,true);}}
async function loadAdminProducts(){if(!requireAdmin())return;const root=document.getElementById('adminProducts');try{const [rows,cats]=await Promise.all([request('/api/admin/products'),request('/api/categories')]);document.getElementById('category_id').innerHTML=cats.map(c=>`<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');root.innerHTML=`<div class="table-wrap"><table><tr><th>Name</th><th>Price</th><th>Stock</th><th>Category</th><th>Actions</th></tr>${rows.map(p=>`<tr><td>${escapeHtml(p.name)} ${p.is_active?'':'(inactive)'}</td><td>${money(p.price)}</td><td>${p.stock}</td><td>${escapeHtml(p.category_name||'')}</td><td><button class="btn light" onclick='editProduct(${JSON.stringify(p).replace(/'/g,"&#39;")})'>Edit</button> <button class="btn danger" onclick="deleteProduct(${p.id})">Deactivate</button></td></tr>`).join('')}</table></div>`;}catch(e){showMessage(root,e.message,true);}
 document.getElementById('productForm').addEventListener('submit',async e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.target).entries()),id=body.id;delete body.id;body.price=Number(body.price);body.stock=Number(body.stock);body.category_id=Number(body.category_id);try{await request('/api/products'+(id?'/'+id:''),{method:id?'PUT':'POST',body:JSON.stringify(body)});e.target.reset();document.getElementById('productId').value='';loadAdminProducts();}catch(err){showMessage(document.getElementById('notice'),err.message,true);}});
}
function editProduct(p){const f=document.getElementById('productForm');for(const k of ['name','description','price','stock','category_id','image_url'])f.elements[k].value=p[k]??'';f.elements.id.value=p.id;window.scrollTo({top:0,behavior:'smooth'});}
async function deleteProduct(id){if(!confirm('Deactivate this product?'))return;try{await request('/api/products/'+id,{method:'DELETE'});loadAdminProducts();}catch(e){alert(e.message);}}
async function loadAdminOrders(){if(!requireAdmin())return;const root=document.getElementById('adminOrders');try{const rows=await request('/api/admin/orders');root.innerHTML=`<div class="table-wrap"><table><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Status</th><th>Update</th></tr>${rows.map(o=>`<tr><td>#${o.id}</td><td>${escapeHtml(o.customer_name)}</td><td>${escapeHtml(o.created_at)}</td><td>${money(o.total_amount)}</td><td>${escapeHtml(o.status)}</td><td><select class="field" onchange="updateOrder(${o.id},this.value)">${['Placed','Shipped','Delivered','Cancelled'].map(s=>`<option ${s===o.status?'selected':''}>${s}</option>`).join('')}</select></td></tr>`).join('')}</table></div>`;}catch(e){showMessage(root,e.message,true);}}
async function updateOrder(id,status){try{await request('/api/admin/orders/'+id+'/status',{method:'PATCH',body:JSON.stringify({status})});alert('Order status updated.');}catch(e){alert(e.message);}}
