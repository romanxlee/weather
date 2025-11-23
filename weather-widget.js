(function () {
    if (!window.Vue) {
        const vueScript = document.createElement("script");
        vueScript.src = "https://unpkg.com/vue@3/dist/vue.global.prod.js";
        vueScript.onload = registerWidget;
        document.head.appendChild(vueScript);
    } else {
        registerWidget();
    }
})();


function registerWidget() {

    class WeatherWidget extends HTMLElement {
        connectedCallback() {

            const defaultCitiesAttr = this.getAttribute("cities") || "";
            const defaultCities = defaultCitiesAttr
                .split(",")
                .map(c => c.trim())
                .filter(Boolean);

            const apiKey = "";

            const root = document.createElement("div");
            this.appendChild(root);

            const { createApp, ref, watch, onMounted } = Vue;

            createApp({
                setup() {
                    const loading = ref(true);
                    const error = ref(null);
                    const weatherData = ref([]);
                    const showSettings = ref(false);
                    const newCityInput = ref("");

                    const userCities = ref([]);
                    const dragIndex = ref(null);

                    const loadCitiesFromStorage = () => {
                        try {
                            const saved = JSON.parse(localStorage.getItem("weatherCities"));
                            if (Array.isArray(saved) && saved.length > 0) {
                                userCities.value = saved;
                                return;
                            }
                        } catch (_) {}

                        userCities.value = [...defaultCities];
                    }

                    const saveCitiesToStorage = () => {
                        localStorage.setItem("weatherCities", JSON.stringify(userCities.value));
                    }

                    watch(userCities, saveCitiesToStorage, { deep: true });

                    const fetchCitiesWeather = async (cities) => {
                        loading.value = true;
                        try {
                            weatherData.value = await Promise.all(
                                cities.map(city =>
                                    fetch(
                                        `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(
                                            city
                                        )}&appid=${apiKey}&units=metric`
                                    ).then(r => r.json())
                                )
                            );
                        } catch (_) {
                            error.value = "Unable to load weather.";
                        } finally {
                            loading.value = false;
                        }
                    }

                    const fetchWeatherByCoords = async (lat, lon) => {
                        try {
                            const res = await fetch(
                                `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`
                            );
                            const data = await res.json();
                            weatherData.value = [data];

                            if (data.name && !userCities.value.includes(data.name)) {
                                userCities.value.unshift(data.name);
                            }
                        } catch (_) {
                            await fetchCitiesWeather(userCities.value);
                        } finally {
                            loading.value = false;
                        }
                    }

                    const getLocation = async () => {
                        if (!navigator.geolocation) {
                            await fetchCitiesWeather(userCities.value);
                            return;
                        }

                        navigator.geolocation.getCurrentPosition(
                            pos => {
                                const { latitude, longitude } = pos.coords;
                                fetchWeatherByCoords(latitude, longitude);
                            },
                            () => {
                                fetchCitiesWeather(userCities.value);
                            }
                        );
                    }

                    const addCity = async () => {
                        const city = newCityInput.value.trim();
                        if (!city || userCities.value.includes(city)) return;

                        userCities.value.push(city);
                        newCityInput.value = "";
                        await fetchCitiesWeather(userCities.value);
                    }

                    const removeCity = async (city) => {
                        userCities.value = userCities.value.filter(c => c !== city);
                        if (userCities.value.length > 0) {
                            await fetchCitiesWeather(userCities.value);
                        } else {
                            weatherData.value = [];
                        }
                    }

                    const dragStart = (index) => {
                        dragIndex.value = index;
                    }

                    const dragEnter = (index) => {
                        if (index === dragIndex.value) return;
                        const arr = [...userCities.value];
                        const moved = arr.splice(dragIndex.value, 1)[0];
                        arr.splice(index, 0, moved);
                        userCities.value = arr;
                        dragIndex.value = index;
                    }

                    const dragEnd = async () => {
                        dragIndex.value = null;
                        await fetchCitiesWeather(userCities.value);
                    }

                    const iconUrl = (icon) => {
                        return `https://openweathermap.org/img/wn/${icon}@2x.png`;
                    }

                    onMounted(async () => {
                        loadCitiesFromStorage();
                        await getLocation();
                    });

                    return {
                        loading,
                        error,
                        weatherData,
                        showSettings,
                        newCityInput,
                        userCities,
                        dragIndex,

                        addCity,
                        removeCity,
                        dragStart,
                        dragEnter,
                        dragEnd,
                        iconUrl
                    };
                },

                template: `
          <div style="font-family: sans-serif; background: #f4f7fb; border: 1px solid #ddd; width: 260px; padding: 12px; position: relative;">

            <button @click="showSettings = !showSettings"
                    style="position: absolute; top: 8px; right: 8px; border: none; background: none; font-size: 18px; cursor: pointer;">
              {{ showSettings ? 'X' : '⚙'}}️
            </button>

            <h3 style="margin-top: 0;">{{ showSettings ? 'Settings' : 'Weather' }}</h3>

            <template v-if="showSettings">
                <div style="margin-bottom: 10px;">
    
                  <div v-for="(city, index) in userCities"
                       :key="city"
                       draggable="true"
                       @dragstart="dragStart(index)"
                       @dragenter.prevent="dragEnter(index)"
                       @dragend="dragEnd"
                       style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; cursor: grab;">
    
                    <span style="cursor: grab; font-size: 16px; margin-right: 6px;">☰</span>
    
                    <span style="flex: 1;">{{ city }}</span>
    
                    <button @click="removeCity(city)"
                            style="border: none; background: none; cursor: pointer; color: red; font-size: 14px;">
                      ✕
                    </button>
                  </div>
    
                  <div style="display: flex; gap: 6px; margin-top: 8px;">
                    <input type="text"
                           v-model="newCityInput"
                           placeholder="Add city..."
                           style="flex: 1; padding: 4px; border: 1px solid #ccc;" />
                    <button @click="addCity"
                            style="padding: 4px 10px; background: #0077ff; color: white; border: none; cursor: pointer;">
                      Add
                    </button>
                  </div>
                </div>
            </template>

            <template v-else>
                <div v-if="loading">Loading...</div>
                <div v-if="error" style="color: red;">{{ error }}</div>
    
                <template v-if="!loading && weatherData.length > 0">
                    <div v-for="city in weatherData"
                         :key="city.id"
                         style="padding: 8px; border-bottom: 1px solid #ddd">
        
                      <strong>{{ city.name }}</strong>
        
                      <div style="display: flex; align-items: center; gap: 8px;">
                        <img :src="iconUrl(city.weather[0].icon)" width="45" height="45" />
                        <div>
                          <div>{{ Math.round(city.main.temp) }}°C</div>
                          <div style="font-size: 12px; color: #666;">
                            {{ city.weather[0].main }}
                          </div>
                          <div style="font-size: 12px; color: #666;">
                            Feels like: {{ Math.round(city.main.feels_like) }}°C
                          </div>
                        </div>
                      </div>
        
                    </div>
                </template>
            </template>

          </div>
        `
            }).mount(root);
        }
    }

    customElements.define("weather-widget", WeatherWidget);
}
