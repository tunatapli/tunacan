(function(){
		var form = document.getElementById('msgForm');
		if(!form) return;
		var toast = document.getElementById('msgToast');
		var hideTimer;
		function showToast(ok, title, sub){
			toast.classList.toggle('error', !ok);
            toast.querySelector('path').setAttribute('d', ok ? 'M16 29 l8 8 l16 -18' : 'M19 19 L37 37 M37 19 L19 37');
			document.getElementById('msgToastTitle').textContent = title;
			document.getElementById('msgToastSub').textContent = sub;
			toast.classList.remove('show'); void toast.offsetWidth; toast.classList.add('show');
			clearTimeout(hideTimer);
			hideTimer = setTimeout(function(){ toast.classList.remove('show'); }, 5500);
		}
		form.addEventListener('submit', function(e){
			e.preventDefault();
			if(form.querySelector('[name="_honey"]') && form.querySelector('[name="_honey"]').value) return;
			var btn = form.querySelector('[type="submit"]');
			var oldVal = btn ? btn.value : '';
			if(btn){ btn.value = 'Sending...'; btn.disabled = true; }
			var data = {};
			new FormData(form).forEach(function(v,k){
				if(k.charAt(0) !== '_' || k === '_subject' || k === '_template') data[k] = v;
			});
			fetch('https://formsubmit.co/ajax/tapli44@gmail.com', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
				body: JSON.stringify(data)
			})
			.then(function(r){ if(!r.ok) throw Error('Delivery failed'); return r.json(); })
			.then(function(result){
                if (result.success !== true && result.success !== 'true') throw Error('Delivery failed');
                showToast(true, 'Message sent!', 'Thank you. I’ll get back to you soon.');
				form.reset();
			})
			.catch(function(){
				showToast(false, 'Could not send', 'Please try again or email me directly.');
			})
			.then(function(){ if(btn){ btn.value = oldVal; btn.disabled = false; } });
		});
	})();
