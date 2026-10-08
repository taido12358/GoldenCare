package com.goldencareapp

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Đọc cảm biến đếm bước phần cứng (TYPE_STEP_COUNTER) — chip đếm liên tục ở tầng OS
 * kể cả khi app đóng, không cần Google Fit hay app ngoài. Giá trị trả về là TỔNG số
 * bước từ lần khởi động máy gần nhất; việc quy ra "bước hôm nay" do JS đảm nhiệm
 * (src/services/stepSensorService.ts).
 */
class StepCounterModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "StepCounter"

    @ReactMethod
    fun isAvailable(promise: Promise) {
        val sensorManager =
            reactApplicationContext.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
        val sensor = sensorManager?.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
        promise.resolve(sensor != null)
    }

    @ReactMethod
    fun getStepsSinceBoot(promise: Promise) {
        val sensorManager =
            reactApplicationContext.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
        val sensor = sensorManager?.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
        if (sensorManager == null || sensor == null) {
            promise.reject("UNAVAILABLE", "Máy không có cảm biến đếm bước")
            return
        }

        val handler = Handler(Looper.getMainLooper())
        // onSensorChanged chạy trên Looper của thread gọi registerListener (NativeModulesThread,
        // vì không truyền Handler riêng), còn timeout dưới đây chạy trên main thread — 2 thread
        // khác nhau cùng có thể chạm `settled` gần như đồng thời. Dùng AtomicBoolean.compareAndSet
        // (thay vì `var settled` thường) để "giành quyền settle" là 1 thao tác atomic, đảm bảo
        // đúng 1 trong 2 nhánh gọi promise.resolve/reject dù race thế nào.
        val settled = AtomicBoolean(false)
        fun settleOnce(block: () -> Unit) {
            if (settled.compareAndSet(false, true)) {
                block()
            }
        }

        val listener = object : SensorEventListener {
            override fun onSensorChanged(event: SensorEvent) {
                settleOnce {
                    sensorManager.unregisterListener(this)
                    promise.resolve(event.values[0].toDouble())
                }
            }

            override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
        }

        val registered =
            sensorManager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_UI)
        if (!registered) {
            promise.reject("REGISTER_FAILED", "Không đăng ký được cảm biến đếm bước")
            return
        }

        // Cảm biến chỉ báo giá trị khi có thay đổi hoặc lần flush kế tiếp — nếu 3 giây
        // không nhận được gì (máy nằm im tuyệt đối / driver lười) thì bỏ cuộc êm.
        handler.postDelayed({
            settleOnce {
                sensorManager.unregisterListener(listener)
                promise.reject("TIMEOUT", "Cảm biến không phản hồi")
            }
        }, 3000)
    }
}
